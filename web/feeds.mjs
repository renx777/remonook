import { XMLParser } from 'fast-xml-parser';
import { decode } from 'html-entities';
import { feedUrl } from '../src/feeds.mjs';
import { previewUrl } from '../src/public-preview-url.mjs';
import { checkPublicHost } from './link-preview.mjs';

const list = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const raw = (x) => (typeof x === 'string' ? x : typeof x?.['#text'] === 'string' ? x['#text'] : '');
const plain = (x, limit) =>
  decode(raw(x).slice(0, 12000))
    .replace(/<[^>]{0,1024}>/g, ' ')
    .replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
    .trim()
    .slice(0, limit);

export function parseFeed(xml, url) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unsupported XML');
  const tree = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    processEntities: false,
    maxNestedTags: 32,
    ignoreDeclaration: true,
    ignorePiTags: true,
  }).parse(xml, true);
  const channel = tree.rss?.channel || tree.feed || tree['rdf:RDF']?.channel;
  if (!channel) throw Error('Missing feed');
  const entries = list(channel.item || channel.entry || tree['rdf:RDF']?.item);
  const items = new Map();
  for (const item of entries.slice(0, 300)) {
    const link = list(item?.link).find((l) => l && (!l['@_rel'] || l['@_rel'] === 'alternate'));
    const address = link?.['@_href'] || raw(link) || raw(item?.guid);
    if (!address || (!link && !/^https?:\/\//i.test(address))) continue;
    let href;
    try {
      const base = new URL(item['@_xml:base'] || channel['@_xml:base'] || url, url);
      href = previewUrl(new URL(decode(address), base).href).href;
    } catch {
      continue;
    }
    if (items.has(href)) continue;
    const time = Date.parse(raw(item.pubDate || item.published || item.updated || item['dc:date']));
    const summary = plain(
      item.description ||
        item.summary ||
        item['content:encoded'] ||
        item.content ||
        item['media:group']?.['media:description'],
      650,
    );
    items.set(href, {
      url: href,
      title: plain(item.title, 240) || summary.slice(0, 100) || new URL(href).hostname,
      summary,
      date: Number.isFinite(time) ? time : 0,
    });
  }
  if (entries.length && !items.size) throw Error('Missing article links');
  return {
    url,
    title: plain(channel.title, 120) || new URL(url).hostname,
    entries: [...items.values()].sort((a, b) => b.date - a.date).slice(0, 40),
  };
}

async function body(response) {
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > 1500000) throw Error('Too large');
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function discover(html, base) {
  for (const [tag] of html.slice(0, 150000).matchAll(/<link\s[^>]{1,4096}>/gi)) {
    const attr = (name) =>
      tag.match(new RegExp('\\s' + name + '\\s*=\\s*["\x27]([^"\x27]+)["\x27]', 'i'))?.[1];
    const href = attr('href');
    if (
      href &&
      /\balternate\b/i.test(attr('rel') || '') &&
      /^application\/(rss|atom)\+xml/i.test(attr('type') || '')
    )
      return feedUrl(new URL(decode(href), base).href);
  }
  throw Error('No feed advertised');
}

export async function fetchFeed(value, { fetcher = fetch, resolveHost = checkPublicHost } = {}) {
  let url = feedUrl(value),
    discovered = false;
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000);
  try {
    for (let i = 0; i < 5; i++) {
      await resolveHost(new URL(url).hostname, fetcher, controller.signal);
      const r = await fetcher(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.5',
          'User-Agent': 'RemoNookFeedReader/1.0 (+https://remonook.com)',
        },
      });
      if (!r.ok) {
        await r.body?.cancel();
        const location = r.headers.get('location');
        if (!location || ![301, 302, 303, 307, 308].includes(r.status)) throw Error('Unavailable');
        url = feedUrl(new URL(location, url).href);
        continue;
      }
      const text = await body(r);
      if (!discovered && /^\s*(?:<!doctype html|<html[\s>])/i.test(text)) {
        url = discover(text, url);
        discovered = true;
        continue;
      }
      return parseFeed(text, url);
    }
    throw Error('Too many redirects');
  } finally {
    clearTimeout(timer);
  }
}

export async function handleFeed(request, env) {
  const url = new URL(request.url);
  const json = (data, status) =>
    Response.json(data, {
      status,
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  if (request.method !== 'GET') return json({}, 405);
  const origin = request.headers.get('Origin'),
    site = request.headers.get('Sec-Fetch-Site');
  if (
    request.headers.get('X-Remo-Feeds') !== '1' ||
    (origin && origin !== url.origin) ||
    (site && site !== 'same-origin')
  )
    return json({}, 403);
  if (env.LINK_PREVIEW_LIMITER) {
    const { success } = await env.LINK_PREVIEW_LIMITER.limit({
      key: 'feeds:' + request.headers.get('CF-Connecting-IP'),
    });
    if (!success) return json({}, 429);
  }
  let target;
  try {
    target = feedUrl(url.searchParams.get('url'));
  } catch {
    return json({}, 400);
  }
  try {
    return json(await fetchFeed(target), 200);
  } catch {
    return json({}, 422);
  }
}
