import test from 'node:test';
import assert from 'node:assert/strict';
import { empty } from './.build/data.mjs';
import { applyDocument, mergeUpdates, projectBuckets } from '../src/sync-buckets.mjs';
import {
  subscriptions,
  foldersOf,
  follow,
  unfollow,
  markRead,
  withRead,
  saveGroup,
  importFolders,
  configure,
  migrate,
} from '../src/feed-sync.mjs';
import { fetchFeed } from '../web/feeds.mjs';
const a = {
  url: 'https://example.org/rss',
  title: 'Science',
  publisher: 'Lab',
  entries: [{ url: 'https://example.org/1', read: true, summary: 'local only' }],
  etag: 'private validator',
};
const b = {
  url: 'https://example.org/atom',
  title: 'Technology',
  entries: [{ url: 'https://example.org/2' }],
};
const group = { id: 'group:abc', name: 'Topics', include: '', exclude: '', smart: false, urls: [] };
test('older local stores seed once, keep aliases and respect deletion and explicit unread from another device', () => {
  const l = migrate({}, [a], [{ ...group, urls: [a.url] }], [], 'first');
  assert.equal(subscriptions(l, [a])[0].entries[0].read, true);
  assert.doesNotMatch(JSON.stringify(l), /local only|private validator/);
  assert.equal(subscriptions(l, [])[0].title, 'Science');
  const next = unfollow(markRead(l, a.entries, false), a.url);
  const again = migrate(next, [a], [{ ...group, urls: [a.url] }], [], 'second');
  assert.deepEqual(subscriptions(again, [a]), []);
  assert.equal(withRead(again, a.entries[0]).read, false);
  assert.deepEqual(foldersOf(follow(again, a))[0].urls, []);
  assert.equal(migrate(l, [b], [], [], 'first'), l);
});
test('offline readers converge on independent read, metadata and membership edits in either order with duplicate deliveries', () => {
  const lib = saveGroup(follow(follow({}, a), b), group, false, null);
  const base = empty();
  base.web.feedLibrary = lib;
  const { states } = applyDocument(new Map(), null, base, { clientID: 1 });
  const changes = [a, b].map((s, i) => {
    const changed = configure(lib, s, i ? s.title : 'New name', !!i, [group.id], [group]);
    return applyDocument(
      states,
      base,
      { ...base, web: { ...base.web, feedLibrary: markRead(changed, s.entries, true) } },
      { clientID: i + 2 },
    ).updates;
  });
  for (const order of [
    [0, 1, 0],
    [1, 0, 1],
  ]) {
    const combined = order.reduce((state, i) => mergeUpdates(state, changes[i]), states);
    const l = projectBuckets(combined).doc.web.feedLibrary;
    assert.deepEqual(foldersOf(l)[0].urls.sort(), [a.url, b.url].sort());
    assert.equal(l['s:' + a.url].alias, 'New name');
    assert.equal(l['s:' + b.url].paused, true);
    assert.ok(subscriptions(l, [a, b]).every((s) => s.entries[0].read));
  }
});
test('folder imports merge, smart rules stay separate and read history is bounded', () => {
  const lib = saveGroup(follow({}, a), { ...group, smart: true, include: 'space' }, false, null);
  const skipped = new Set();
  const next = importFolders(lib, [{ ...a, folders: ['Topics', 'Research'] }], skipped);
  assert.deepEqual([...skipped], ['Topics']);
  assert.equal(foldersOf(next).length, 2);
  const bounded = markRead(
    { 'r:old': 1 },
    Array.from({ length: 3200 }, (_, i) => ({ url: String(i) })),
    true,
    5,
  );
  assert.equal(Object.keys(bounded).length, 3200);
  assert.equal(bounded['r:old'], undefined);
});
test('304 reuses local entries, validators are scoped to the initial public feed request', async () => {
  const resolveHost = async () => {};
  const etag = 'W/"feed1"',
    modified = 'Sun, 06 Nov 1994 08:49:37 GMT';
  const fetcher = async (url, { headers }) => {
    if (url === a.url) {
      assert.equal(headers['If-None-Match'], etag);
      assert.equal(headers['If-Modified-Since'], modified);
      return new Response(null, { status: 304 });
    }
    assert.equal(headers['If-None-Match'], undefined);
    assert.equal(headers['If-Modified-Since'], undefined);
    return new Response(
      '<rss><channel><title>Lab</title><item><title>News</title><link>https://example.org/news</link></item></channel></rss>',
      { headers: { etag, 'last-modified': modified } },
    );
  };
  assert.deepEqual(await fetchFeed(a.url, { resolveHost, fetcher, etag, modified }), { unchanged: true });
  const res = await fetchFeed(a.url, {
    resolveHost,
    etag,
    modified,
    fetcher: (url, init) => (url === a.url ? Response.redirect(b.url) : fetcher(url, init)),
  });
  assert.equal(res.etag, etag);
  assert.equal(res.modified, modified);
  await fetchFeed(b.url, { resolveHost, fetcher, etag: 'bad\nvalue', modified: 'bad' });
});
