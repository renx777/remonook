import { localMeta } from './data-store';
import { MAX_FEEDS, mergeEntries } from './feeds.mjs';

export type Entry = {
  thumbnail?: string;
  title: string;
  url: string;
  summary: string;
  date: number;
  read: boolean;
};
export type Source = { title: string; url: string; updated: number; entries: Entry[] };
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
export async function getFeed(owner: string, url: string, adding: boolean, signal: AbortSignal) {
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
      title: data.title,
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
