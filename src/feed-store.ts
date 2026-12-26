import { localMeta } from './data-store';
import { downloadSize, feedUrl, mergeEntries } from './feeds.mjs';

export type Entry = {
  letter?: string;
  thumbnail?: string;
  title: string;
  url: string;
  summary: string;
  date: number;
  read: boolean;
};
export type Source = {
  publisher?: string;
  etag?: string;
  modified?: string;
  cacheOnly?: boolean;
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
export function forgetCache(owner: string, url: string) {
  return localMeta(owner, (store) => result(store.delete(prefix + url)));
}
export async function getFeed(
  owner: string,
  url: string,
  adding: boolean,
  signal: AbortSignal,
  importName?: string,
) {
  const prior = adding
    ? undefined
    : await localMeta(owner, (store) => result<Source | undefined>(store.get(prefix + url)));
  const headers: Record<string, string> = { 'X-Remo-Feeds': '1' };
  if (prior?.etag) headers['X-Remo-ETag'] = prior.etag;
  if (prior?.modified) headers['X-Remo-Modified'] = prior.modified;
  const response = await fetch('/api/feeds?url=' + encodeURIComponent(url), {
    signal,
    headers,
    credentials: 'omit',
    cache: 'no-store',
  });
  if (response.status === 429) throw Error('Refresh limit reached. Try again in a minute.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw Error('Could not read this feed. Try its direct public RSS or Atom address.');
  const data = await response.json();
  signal.throwIfAborted();
  const key = adding ? feedUrl(data.url) : url;
  return localMeta(owner, async (store) => {
    const current = await result<Source | undefined>(store.get(prefix + key));
    signal.throwIfAborted();
    if (!adding && current?.updated !== prior?.updated) return current;
    if (data.unchanged && !current) throw Error('Missing cached feed.');
    const next: Source = data.unchanged
      ? { ...current!, updated: Date.now() }
      : {
          cacheOnly: true,
          url: key,
          publisher: data.title,
          title: importName || data.title,
          updated: Date.now(),
          etag: data.url === key ? data.etag : undefined,
          modified: data.url === key ? data.modified : undefined,
          entries: mergeEntries(current?.entries || [], data.entries),
        };
    store.put(next, prefix + key);
    return next;
  });
}

export type FeedGroup = {
  id: string;
  name: string;
  smart: boolean;
  monitor?: boolean;
  matchAll?: boolean;
  titlesOnly?: boolean;
  urls: string[];
  include: string;
  exclude: string;
};
const groupPrefix = 'feed-group-v1:';
const groupsRange = () => IDBKeyRange.bound(groupPrefix, groupPrefix + '\uffff');
export const loadGroups = (owner: string) =>
  localMeta(owner, (store) => result<FeedGroup[]>(store.getAll(groupsRange())));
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

export type ImportRow = { url: string; title: string; folders: string[] };

export type Letter = {
  url: string;
  title: string;
  publisher: string;
  body: string;
  date: number;
  read: boolean;
};
const letterKey = 'feed-letters-v1';
export function localLetters(owner: string, change?: (letters: Letter[]) => Letter[]) {
  return localMeta(owner, async (store) => {
    const current = (await result<Letter[] | undefined>(store.get(letterKey))) || [];
    if (!change) return current;
    const updated = change(current);
    store.put(updated, letterKey);
    return updated;
  });
}
