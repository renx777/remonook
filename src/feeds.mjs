import { previewUrl } from './public-preview-url.mjs';

export const MAX_FEEDS = 40;
export function feedUrl(value) {
  const url = previewUrl(value);
  if (url.protocol !== 'https:' || url.port || /(^|\.)remonook\.com\.?$/i.test(url.hostname))
    throw Error('Use a public HTTPS feed address.');
  if (/^(www\.|m\.)?youtube\.com$/i.test(url.hostname)) {
    const channel = url.pathname.match(/^\/channel\/(UC[\w-]{22})\/?$/)?.[1];
    if (channel) return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + channel;
  }
  return url.href;
}

// Apply shortcuts only to explicit subscriptions, never to articles, images or redirects.
export function subscriptionUrl(value) {
  const url = new URL(feedUrl(value));
  if (url.search) return url.href;
  const path = url.pathname.replace(/\/$/, '');
  if (
    /^[a-z0-9-]+\.substack\.com$/.test(url.hostname) &&
    !['www', 'api'].includes(url.hostname.split('.')[0]) &&
    (!path || path === '/archive')
  )
    url.pathname = '/feed';
  if (
    ['medium.com', 'www.medium.com'].includes(url.hostname) &&
    /^\/@?[a-z0-9_.-]+$/i.test(path) &&
    path !== '/feed'
  )
    url.pathname = '/feed' + path;
  if (url.hostname === 'github.com' && /^\/[a-z0-9-]+\/[a-z0-9_.-]+(?:\/releases)?$/i.test(path))
    url.pathname = path.replace(/\/releases$/, '') + '/releases.atom';
  return url.href;
}

export function mergeEntries(previous, incoming) {
  const old = new Map(previous.map((item) => [item.url, item]));
  const result = new Map();
  for (const entry of incoming) {
    const match = old.get(entry.url);
    result.set(entry.url, { ...entry, read: match?.read ?? false });
  }
  for (const entry of previous) if (!result.has(entry.url)) result.set(entry.url, entry);
  return [...result.values()].slice(0, 80);
}

export function opmlPlan(doc) {
  if (doc.doctype || doc.documentElement.nodeName !== 'opml' || doc.querySelector('parsererror'))
    throw Error('Select a valid OPML subscription file.');
  const byUrl = new Map();
  let skipped = 0;
  const outlines = doc.querySelectorAll('body outline[xmlUrl]');
  if (outlines.length > 2000) throw Error('Choose a smaller OPML file (2,000 entries maximum).');
  const name = (el) =>
    (el.getAttribute('text')?.trim() || el.getAttribute('title')?.trim() || '').replace(/\s+/g, ' ');
  for (const el of outlines) {
    let url;
    try {
      url = feedUrl(el.getAttribute('xmlUrl'));
    } catch {
      skipped++;
      continue;
    }
    const row = byUrl.get(url) || { url, title: name(el).slice(0, 160), folders: [] };
    const path = [];
    for (let parent = el.parentElement; parent?.localName === 'outline'; parent = parent.parentElement) {
      if (path.length >= 24) throw Error('OPML folders are nested too deeply.');
      const label = name(parent);
      if (label) path.unshift(label);
    }
    const folder = path.join(' / ');
    if (folder.length > 60) throw Error('Shorten OPML folder names to 60 characters before importing.');
    if (folder && !row.folders.includes(folder)) row.folders.push(folder);
    byUrl.set(url, row);
  }
  return { rows: [...byUrl.values()], skipped };
}
export function opmlAddresses(doc) {
  const { rows, skipped } = opmlPlan(doc);
  return { urls: rows.map((row) => row.url), skipped };
}

const escape = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function subscriptionsXml(sources, groups = []) {
  const line = (s) => '<outline type="rss" text="' + escape(s.title) + '" xmlUrl="' + escape(s.url) + '"/>';
  const grouped = new Set(),
    rows = [];
  for (const group of groups) {
    if (group.smart) continue;
    const members = sources.filter((s) => group.urls.includes(s.url));
    if (!members.length) continue;
    members.forEach((s) => grouped.add(s.url));
    rows.push('<outline text="' + escape(group.name) + '">' + members.map(line).join('') + '</outline>');
  }
  rows.push(...sources.filter((s) => !grouped.has(s.url)).map(line));
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>RemoNook Feeds</title></head><body>\n' +
    rows.join('\n') +
    '\n</body></opml>'
  );
}

// Compile literal rules once per view. Publisher text is never interpreted as a pattern.
export function feedMatches(group) {
  const terms = (value) =>
    value
      .toLowerCase()
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  const include = terms(group.include),
    exclude = terms(group.exclude),
    urls = new Set(group.urls);
  return ({ source, searchText, item }) => {
    if (!group.smart) return urls.has(source.url);
    const text = group.titlesOnly ? (item?.title || '').toLowerCase() : searchText;
    const contains = (t) => text.includes(t);
    return (
      (!include.length || (group.matchAll ? include.every(contains) : include.some(contains))) &&
      !exclude.some(contains)
    );
  };
}
export function datedEntries(rows, days, oldest, now) {
  const visible = days ? rows.filter((r) => r.item.date > 0 && r.item.date >= now - days * 86400000) : rows;
  return oldest
    ? [...visible].sort((a, b) => (a.item.date || Infinity) - (b.item.date || Infinity))
    : visible;
}

// Refreshes must never replace a readable copy with an empty or malformed response.
export function readableArticle(data) {
  return (
    Number.isFinite(data?.minutes) &&
    data.minutes > 0 &&
    Array.isArray(data.blocks) &&
    data.blocks.length > 0 &&
    data.blocks.length <= 2000 &&
    data.blocks.every(
      (b) =>
        typeof b?.text === 'string' &&
        b.text.trim() &&
        (b.heading === undefined || typeof b.heading === 'boolean') &&
        (b.kind === undefined || ['item', 'code', 'quote'].includes(b.kind)),
    ) &&
    (data.truncated === undefined || typeof data.truncated === 'boolean')
  );
}

export function downloadSize(remaining, article) {
  if (!readableArticle(article)) throw Error('Full text unavailable.');
  const bytes = new TextEncoder().encode(JSON.stringify(article)).length;
  if (remaining.length >= 100 || remaining.reduce((sum, d) => sum + d.bytes, bytes) > 20 * 1024 * 1024)
    throw Error('Offline storage limit reached. Remove a download first.');
  return bytes;
}
