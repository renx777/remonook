import { localMeta } from './data-store';
import { downloadSize, MAX_FEEDS, mergeEntries } from './feeds.mjs';

export type Entry = {
  thumbnail?: string;
  title: string;
  url: string;
  summary: string;
  date: number;
  read: boolean;
};
export type Source = {
  publisher?: string;
  paused?: boolean;
  title: string;
  url: string;
  updated: number;
  entries: Entry[];
};
const prefix = 'feeds-v1:';
const range = () => IDBKeyRange.bound(prefix, prefix + '\uffff');
function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export const loadFeeds = (owner: string): Promise<Source[]> =>
  localMeta(owner, (store) => result(store.getAll(range())));
export function changeFeed(
  owner: string,
  url: string,
  change: (current: Source | undefined) => Source | undefined,
) {
  return localMeta(owner, async (store) => {
    const key = prefix + url;
    const current = await result<Source | undefined>(store.get(key));
    const next = change(current);
    if (next && !current && (await result(store.count(range()))) >= MAX_FEEDS)
      throw Error('Subscription limit reached.');
    if (next) store.put(next, key);
    else if (current) {
      store.delete(key);
      const groups = await result<FeedGroup[]>(store.getAll(groupsRange()));
      for (const g of groups) {
        if (!g.smart && g.urls.includes(url))
          store.put({ ...g, urls: g.urls.filter((u) => u !== url) }, groupPrefix + g.id);
      }
    }
    return next;
  });
}
export async function getFeed(
  owner: string,
  url: string,
  adding: boolean,
  signal: AbortSignal,
  importName?: string,
) {
  const response = await fetch('/api/feeds?url=' + encodeURIComponent(url), {
    signal,
    headers: { 'X-Remo-Feeds': '1' },
    credentials: 'omit',
    cache: 'no-store',
  });
  if (response.status === 429) throw Error('Refresh limit reached. Try again in a minute.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw Error('Could not read this feed. Try its direct public RSS or Atom address.');
  const data = await response.json();
  signal.throwIfAborted();
  const key = adding ? data.url : url;
  return changeFeed(owner, key, (current) => {
    if (!adding && !current) return;
    return {
      url: key,
      publisher: data.title,
      paused: current?.paused,
      title: current
        ? current.publisher && current.title !== current.publisher
          ? current.title
          : data.title
        : importName || data.title,
      updated: Date.now(),
      entries: mergeEntries(current?.entries || [], data.entries),
    };
  });
}

export type FeedGroup = {
  id: string;
  name: string;
  smart: boolean;
  urls: string[];
  include: string;
  exclude: string;
};
const groupPrefix = 'feed-group-v1:';
const groupsRange = () => IDBKeyRange.bound(groupPrefix, groupPrefix + '\uffff');
export const loadGroups = (owner: string) =>
  localMeta(owner, (store) => result<FeedGroup[]>(store.getAll(groupsRange())));
export function storeGroup(owner: string, group: FeedGroup, remove: boolean) {
  return localMeta(owner, async (store) => {
    const groups = await result<FeedGroup[]>(store.getAll(groupsRange()));
    const others = groups.filter((g) => g.id !== group.id);
    if (remove) {
      store.delete(groupPrefix + group.id);
      return others;
    }
    if (others.some((g) => g.name.toLowerCase() === group.name.toLowerCase()))
      throw Error('Choose a different name.');
    if (others.length >= 50) throw Error('Limit of 50 folders and smart feeds reached.');
    store.put(group, groupPrefix + group.id);
    return [...others, group];
  });
}

// Keep small descriptors separate so opening Feeds never reads all downloaded text.
export type TextArticle = { minutes: number; blocks: { heading: boolean; text: string }[] };
export type DownloadInfo = {
  sourceUrl: string;
  title: string;
  item: Entry;
  savedAt: number;
  bytes: number;
};
const indexKey = 'feed-downloads-v1';
const bodyKey = (url: string) => 'feed-article-v1:' + url;
const downloads = (store: IDBObjectStore) =>
  result<DownloadInfo[] | undefined>(store.get(indexKey)).then((rows) => rows || []);
export const loadDownloads = (owner: string) => localMeta(owner, downloads);
export const readDownload = (owner: string, url: string) =>
  localMeta(owner, (store) => result<TextArticle | undefined>(store.get(bodyKey(url))));
export function storeDownload(owner: string, source: Source, item: Entry, article: TextArticle | null) {
  return localMeta(owner, async (store) => {
    const entries = await downloads(store);
    const remaining = entries.filter((d) => d.item.url !== item.url);
    if (article) {
      const bytes = downloadSize(remaining, article);
      const prior = entries.find((d) => d.item.url === item.url);
      const next = {
        sourceUrl: source.url,
        title: source.title,
        item: { ...item, read: prior?.item.read ?? item.read },
        savedAt: Date.now(),
        bytes,
      };
      remaining.unshift(next);
      store.put(article, bodyKey(item.url));
    } else store.delete(bodyKey(item.url));
    store.put(remaining, indexKey);
    return remaining;
  });
}

export function markArticles(owner: string, source: Source, urls: Set<string>, read: boolean) {
  return localMeta(owner, async (store) => {
    const key = prefix + source.url;
    const current = await result<Source | undefined>(store.get(key));
    const mark = (item: Entry) => (urls.has(item.url) ? { ...item, read } : item);
    const next = current && { ...current, entries: current.entries.map(mark) };
    if (next) store.put(next, key);
    const copies = await downloads(store);
    const updated = copies.map((d) =>
      d.sourceUrl === source.url && urls.has(d.item.url) ? { ...d, item: mark(d.item) } : d,
    );
    if (updated.some((d, i) => d !== copies[i])) store.put(updated, indexKey);
    return { next, updated };
  });
}

export type ImportRow = { url: string; title: string; folders: string[] };
export function importMemberships(owner: string, rows: ImportRow[]) {
  return localMeta(owner, async (store) => {
    const groups = await result<FeedGroup[]>(store.getAll(groupsRange()));
    const live = new Set(await result<IDBValidKey[]>(store.getAllKeys(range())));
    const skipped = new Set<string>();
    for (const row of rows) {
      if (!live.has(prefix + row.url)) continue;
      for (const name of row.folders) {
        let group = groups.find((g) => g.name.toLowerCase() === name.toLowerCase());
        if (group?.smart || (!group && groups.length >= 50)) {
          skipped.add(name);
          continue;
        }
        if (!group) {
          group = {
            id: 'group:' + crypto.randomUUID(),
            smart: false,
            name,
            include: '',
            exclude: '',
            urls: [],
          };
          groups.push(group);
        }
        if (!group.urls.includes(row.url)) group.urls.push(row.url);
      }
    }
    for (const g of groups) if (!g.smart) store.put(g, groupPrefix + g.id);
    return { groups, skipped: [...skipped] };
  });
}

export function configureFeed(
  owner: string,
  url: string,
  name: string,
  paused: boolean,
  folders: string[],
) {
  return localMeta(owner, async (store) => {
    const source = await result<Source | undefined>(store.get(prefix + url));
    if (!source) throw Error('Subscription no longer available.');
    source.publisher ??= source.title;
    source.title = name.trim() || source.publisher;
    source.paused = paused;
    store.put(source, prefix + url);
    const groups = await result<FeedGroup[]>(store.getAll(groupsRange()));
    for (const g of groups) {
      if (g.smart || folders.includes(g.id) === g.urls.includes(url)) continue;
      g.urls = folders.includes(g.id) ? [...g.urls, url] : g.urls.filter((u) => u !== url);
      store.put(g, groupPrefix + g.id);
    }
    return { source, groups };
  });
}
