import { feedMatches } from './feeds.mjs';
import { withRead } from './feed-sync.mjs';
import { previewUrl } from './public-preview-url.mjs';

// Keep publisher-specific identifiers and meaningful query strings intact.
export function storyKey(address) {
  const url = new URL(address);
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid)$/i.test(name)) url.searchParams.delete(name);
  }
  return url.href;
}

export function groupStories(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.story ?? storyKey(row.item.url);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}
export function monitors(groups) {
  const rules = groups
    .filter((g) => g.smart && g.monitor)
    .map((g) => ({ name: g.name, test: feedMatches(g) }));
  return (row) => rules.filter((r) => r.test(row)).map((r) => r.name);
}

// One workspace key per story. Never send excerpts, images or offline bodies.
export function queueItems(lib) {
  return Object.entries(lib)
    .filter(([k, v]) => k.startsWith('q:') && v && !v.deleted)
    .map(([, v]) => v)
    .sort((a, b) => a.rank - b.rank || a.url.localeCompare(b.url));
}
export function editQueue(lib, source, item, action) {
  const key = 'q:' + storyKey(item.url);
  const existing = lib[key] && !lib[key].deleted;
  if (action === 'remove') return existing ? { ...lib, [key]: { deleted: true } } : lib;
  if (action === 'first' && !existing) return lib;
  if (action === 'add' && existing) return lib;
  const list = queueItems(lib);
  if (!existing && list.length >= 200)
    throw Error('The queue holds 200 stories. Remove one before adding more.');
  if (action === 'first') return { ...lib, [key]: { ...lib[key], rank: list[0].rank - 1 } };
  return {
    ...lib,
    [key]: {
      url: item.url,
      title: item.title,
      sourceUrl: source.url,
      publisher: source.title,
      date: item.date || 0,
      rank: (list.at(-1)?.rank ?? 0) + 1,
      deleted: false,
    },
  };
}
export function queueSources(lib, rows) {
  const live = new Map(rows.map((r) => [r.item.url, r]));
  return queueItems(lib).flatMap((q) => {
    try {
      previewUrl(q.url);
      previewUrl(q.sourceUrl);
    } catch {
      return [];
    }
    const row = live.get(q.url);
    const item = row?.item ?? withRead(lib, { url: q.url, title: q.title, date: q.date, summary: '' });
    return [{ url: q.sourceUrl, title: row?.source.title ?? q.publisher, updated: 0, entries: [item] }];
  });
}
