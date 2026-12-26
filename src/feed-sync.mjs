import { feedUrl, MAX_FEEDS } from './feeds.mjs';

// Independent workspace leaves. Never sync fetched articles, validators or device preferences.
function live(lib, prefix) {
  return Object.entries(lib).filter(([k, v]) => k.startsWith(prefix) && v && !v.deleted);
}
export function subscriptions(lib, cache) {
  const byUrl = new Map(cache.map((s) => [s.url, s]));
  return live(lib, 's:')
    .flatMap(([key, meta]) => {
      const url = key.slice(2);
      try {
        if (feedUrl(url) !== url) return [];
      } catch {
        return [];
      }
      const local = byUrl.get(url);
      return [
        {
          ...local,
          url,
          title: meta.alias || local?.publisher || meta.title || url,
          paused: !!meta.paused,
          updated: local?.updated || 0,
          entries: (local?.entries || []).map((item) => withRead(lib, item)),
        },
      ];
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}
export function foldersOf(lib) {
  return live(lib, 'g:').map(([key, g]) => ({
    id: key.slice(2),
    name: g.name,
    smart: g.smart,
    monitor: !!g.monitor,
    matchAll: !!g.matchAll,
    titlesOnly: !!g.titlesOnly,
    include: g.include,
    exclude: g.exclude,
    urls: Object.keys(g)
      .filter((k) => k.startsWith('s:') && g[k] && lib[k] && !lib[k].deleted)
      .map((k) => k.slice(2)),
  }));
}
export function follow(lib, source) {
  const key = 's:' + source.url;
  if (lib[key] && !lib[key].deleted) return lib;
  if (live(lib, 's:').length >= MAX_FEEDS) throw Error('Subscription limit reached.');
  return { ...lib, [key]: metadata(source) };
}
function metadata(s) {
  return {
    title: s.publisher || s.title,
    alias: s.publisher && s.publisher !== s.title ? s.title : '',
    paused: !!s.paused,
    deleted: false,
  };
}
export function unfollow(lib, url) {
  const key = 's:' + url;
  const next = { ...lib, [key]: { deleted: true } };
  for (const [id, g] of live(lib, 'g:')) if (g[key]) next[id] = { ...g, [key]: false };
  return next;
}
export function configure(lib, source, name, paused, folders, previous) {
  const key = 's:' + source.url;
  if (!lib[key] || lib[key].deleted) throw Error('Subscription no longer available.');
  const next = { ...lib, [key]: { ...lib[key] } };
  if (name.trim() !== source.title) next[key].alias = name.trim();
  if (paused !== source.paused) next[key].paused = paused;
  for (const g of previous) {
    const id = 'g:' + g.id;
    if (!g.smart && lib[id] && !lib[id].deleted && folders.includes(g.id) !== g.urls.includes(source.url))
      next[id] = { ...lib[id], [key]: folders.includes(g.id) };
  }
  return next;
}
function groupRecord(draft, previous, current) {
  const g = { ...current, deleted: false };
  for (const field of ['name', 'smart', 'include', 'exclude', 'monitor', 'matchAll', 'titlesOnly'])
    if (draft[field] !== previous?.[field]) g[field] = draft[field];
  for (const url of new Set([...draft.urls, ...(previous?.urls || [])])) {
    if (!previous || previous.urls.includes(url) !== draft.urls.includes(url))
      g['s:' + url] = draft.urls.includes(url);
  }
  return g;
}
export function saveGroup(lib, draft, remove, previous) {
  const key = 'g:' + draft.id;
  if (remove) return { ...lib, [key]: { deleted: true } };
  if (previous?.id && (!lib[key] || lib[key].deleted)) throw Error('Folder no longer available.');
  const others = foldersOf(lib).filter((g) => g.id !== draft.id);
  if (others.some((g) => g.name.toLowerCase() === draft.name.toLowerCase()))
    throw Error('Choose a different name.');
  if (others.length >= 50 && !previous?.id) throw Error('Limit of 50 folders and smart feeds reached.');
  return { ...lib, [key]: groupRecord(draft, previous?.id ? previous : null, lib[key]) };
}
export function importFolders(lib, rows, skipped) {
  const next = { ...lib };
  const groups = foldersOf(lib);
  for (const row of rows) {
    const key = 's:' + row.url;
    if (!lib[key] || lib[key].deleted) continue;
    for (const name of row.folders) {
      let g = groups.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (g?.smart || (!g && groups.length >= 50)) {
        skipped.add(name);
        continue;
      }
      if (!g) {
        g = { id: 'group:' + crypto.randomUUID(), smart: false, name, include: '', exclude: '', urls: [] };
        groups.push(g);
        next['g:' + g.id] = groupRecord(g);
      }
      const id = 'g:' + g.id;
      next[id] = { ...next[id], [key]: true };
    }
  }
  return next;
}
export function withRead(lib, item) {
  return { ...item, read: (lib['r:' + item.url] || 0) > 0 };
}
export function markRead(lib, items, read, now = Date.now()) {
  const next = { ...lib };
  for (const item of items) next['r:' + item.url] = read ? now : -now;
  const keys = Object.keys(next).filter((k) => k.startsWith('r:'));
  const excess = keys.length - MAX_FEEDS * 80;
  if (excess > 0)
    for (const key of keys.sort((a, b) => Math.abs(next[a]) - Math.abs(next[b])).slice(0, excess))
      delete next[key];
  return next;
}
export function migrate(lib, cache, groups, downloads, device) {
  const marker = 'migration:' + device;
  if (lib[marker] || (!groups.length && !cache.length && !downloads.length)) return lib;
  const next = { ...lib, [marker]: true };
  const read = (item) => {
    if (item.read) next['r:' + item.url] ??= 1;
  };
  for (const s of cache) {
    if (s.cacheOnly) continue;
    next['s:' + s.url] ??= metadata(s);
    s.entries.forEach(read);
  }
  for (const g of groups) next['g:' + g.id] ??= groupRecord(g);
  for (const d of downloads) read(d.item);
  return next;
}
