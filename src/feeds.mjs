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

export function opmlAddresses(doc) {
  if (doc.doctype || doc.documentElement.nodeName !== 'opml' || doc.querySelector('parsererror'))
    throw Error('Select a valid OPML subscription file.');
  const urls = new Set();
  let skipped = 0;
  for (const el of doc.querySelectorAll('body outline[xmlUrl]')) {
    try {
      urls.add(feedUrl(el.getAttribute('xmlUrl')));
    } catch {
      skipped++;
    }
  }
  return { urls: [...urls], skipped };
}

const escape = (value) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function subscriptionsXml(sources) {
  const rows = sources.map(
    (s) => '<outline type="rss" text="' + escape(s.title) + '" xmlUrl="' + escape(s.url) + '"/>',
  );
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
  return ({ source, searchText }) =>
    group.smart
      ? (!include.length || include.some((t) => searchText.includes(t))) &&
        !exclude.some((t) => searchText.includes(t))
      : urls.has(source.url);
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
        (b.heading === undefined || typeof b.heading === 'boolean'),
    )
  );
}

export function downloadSize(remaining, article) {
  if (!readableArticle(article)) throw Error('Full text unavailable.');
  const bytes = new TextEncoder().encode(JSON.stringify(article)).length;
  if (remaining.length >= 100 || remaining.reduce((sum, d) => sum + d.bytes, bytes) > 20 * 1024 * 1024)
    throw Error('Offline storage limit reached. Remove a download first.');
  return bytes;
}
