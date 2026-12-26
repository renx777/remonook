import { articleText } from './feed-article.mjs';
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

function parseJsonFeed(text, url) {
  const data = JSON.parse(text);
  if (
    !['https://jsonfeed.org/version/1', 'https://jsonfeed.org/version/1.1'].includes(data?.version) ||
    !Array.isArray(data.items)
  )
    throw Error('Unsupported JSON Feed');
  const items = new Map();
  for (const row of data.items.slice(0, 300)) {
    const address = row?.url || row?.external_url;
    if (typeof address !== 'string' || !address.trim()) continue;
    let href;
    try {
      href = previewUrl(new URL(address, url).href).href;
    } catch {
      continue;
    }
    if (items.has(href)) continue;
    const summary = plain(row.summary || row.content_text || row.content_html, 650);
    const date = Date.parse(raw(row.date_published || row.date_modified));
    let thumbnail;
    if (typeof row.image === 'string' && row.image)
      try {
        thumbnail = feedUrl(new URL(row.image, href).href);
      } catch {}
    items.set(href, {
      url: href,
      title: plain(row.title, 240) || summary.slice(0, 100) || new URL(href).hostname,
      summary,
      date: Number.isFinite(date) ? date : 0,
      thumbnail,
    });
  }
  if (data.items.length && !items.size) throw Error('Missing article links');
  return {
    url,
    title: plain(data.title, 120) || new URL(url).hostname,
    entries: [...items.values()].sort((a, b) => b.date - a.date).slice(0, 40),
  };
}
export function parseFeed(xml, url) {
  if (xml.trimStart().startsWith('{')) return parseJsonFeed(xml.trimStart(), url);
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
    const media = [
      item['media:thumbnail'],
      item['media:group']?.['media:thumbnail'],
      item['media:content'],
      item.enclosure,
    ]
      .flat()
      .find((m) => m?.['@_url'] && (!m['@_type'] || m['@_type'].startsWith('image/')));
    let thumbnail;
    if (media)
      try {
        thumbnail = feedUrl(new URL(decode(media['@_url']), href).href);
      } catch {}
    items.set(href, {
      thumbnail,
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

async function body(response, limit) {
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) throw Error('Too large');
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
      /^application\/(?:(?:rss|atom)\+xml|feed\+json)(?:\s*;|$)/i.test(attr('type') || '')
    )
      return feedUrl(new URL(decode(href), base).href);
  }
  throw Error('No feed advertised');
}

function validators(etag, modified) {
  const headers = {};
  if (etag?.length <= 256 && /^(?:W\/)?"[!#-~]*"$/.test(etag)) headers['If-None-Match'] = etag;
  if (
    modified?.length === 29 &&
    Number.isFinite(Date.parse(modified)) &&
    new Date(modified).toUTCString() === modified
  )
    headers['If-Modified-Since'] = modified;
  return headers;
}
export async function fetchFeed(
  value,
  { fetcher = fetch, resolveHost = checkPublicHost, article = false, etag = null, modified = null } = {},
) {
  let url = feedUrl(value),
    discovered = false;
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000);
  try {
    for (let i = 0; i < 5; i++) {
      await resolveHost(new URL(url).hostname, fetcher, controller.signal);
      const conditional = !article && i === 0 ? validators(etag, modified) : {};
      const r = await fetcher(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          ...conditional,
          Accept: article
            ? 'text/html'
            : 'application/rss+xml, application/atom+xml, application/feed+json, application/json;q=0.8, application/xml, text/xml, text/html;q=0.5',
          'User-Agent': 'RemoNookFeedReader/1.0 (+https://remonook.com)',
        },
      });
      if (r.status === 304 && Object.keys(conditional).length) return { unchanged: true };
      if (!r.ok) {
        await r.body?.cancel();
        const location = r.headers.get('location');
        if (!location || ![301, 302, 303, 307, 308].includes(r.status)) throw Error('Unavailable');
        url = feedUrl(new URL(location, url).href);
        continue;
      }
      if (article && !/^text\/html\b/i.test(r.headers.get('content-type') || '')) {
        await r.body?.cancel();
        throw Error('HTML only');
      }
      // News article pages often exceed 1.5 MB of markup. Feeds stay at the smaller bound.
      const text = await body(r, article ? 5000000 : 1500000);
      if (article) return articleText(text);
      if (!discovered && /^\s*(?:<!doctype html|<html[\s>])/i.test(text)) {
        url = discover(text, url);
        discovered = true;
        continue;
      }
      const tags = validators(r.headers.get('etag'), r.headers.get('last-modified'));
      return {
        ...parseFeed(text, url),
        ...(tags['If-None-Match'] && { etag: tags['If-None-Match'] }),
        ...(tags['If-Modified-Since'] && { modified: tags['If-Modified-Since'] }),
      };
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
    return json(
      await fetchFeed(target, {
        etag: request.headers.get('X-Remo-ETag'),
        modified: request.headers.get('X-Remo-Modified'),
        article: url.searchParams.get('article') === '1',
      }),
      200,
    );
  } catch {
    return json({}, 422);
  }
}
