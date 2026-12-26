import test from 'node:test';
import assert from 'node:assert/strict';
import { empty } from './.build/data.mjs';
import { applyDocument, mergeUpdates, projectBuckets } from '../src/sync-buckets.mjs';
import { saveGroup, foldersOf, markRead } from '../src/feed-sync.mjs';
import {
  editQueue,
  queueItems,
  queueSources,
  monitors,
  groupStories,
  storyKey,
} from '../src/feed-intelligence.mjs';
const source = { title: 'Science', url: 'https://example.org/feed' };
const item = {
  title: 'Moon launch',
  url: 'https://example.org/story?utm_medium=rss',
  summary: 'do not sync',
  date: 12,
};
const other = { ...item, title: 'Other', url: 'https://example.org/other' };
const rule = {
  id: 'group:science',
  name: 'Lunar',
  include: 'moon, launch',
  exclude: 'delayed',
  smart: true,
  matchAll: true,
  monitor: true,
  titlesOnly: true,
  urls: [],
};
test('tracked phrases survive sync projection and exclusions win over all included terms', () => {
  const lib = saveGroup({}, rule, false, null);
  const check = monitors(foldersOf(lib));
  assert.deepEqual(check({ item }), ['Lunar']);
  assert.deepEqual(check({ item: { title: 'Moon' }, searchText: 'moon launch' }), []);
  assert.deepEqual(check({ item: { title: 'Moon launch delayed' } }), []);
  const off = saveGroup(lib, { ...rule, monitor: false }, false, rule);
  assert.deepEqual(monitors(foldersOf(off))({ item }), []);
});
test('tracking parameters group matching addresses but preserve meaningful query parameters and other publishers', () => {
  const base = 'https://example.org/story';
  assert.equal(storyKey(item.url), base);
  const rows = [
    item.url,
    base + '?fbclid=123',
    base + '?id=1',
    base + '?id=2',
    'https://news.org/story',
  ].map((url) => ({ item: { ...item, url } }));
  assert.equal(groupStories(rows).size, 4);
  assert.equal(groupStories(rows).get(base).length, 2);
});
test('queue preserves order across cache loss, explicit removal and re-addition', () => {
  const add = (l, i) => editQueue(l, source, i, 'add');
  const lib = add(add({}, item), other);
  assert.equal(add(lib, { ...item, url: storyKey(item.url) }), lib);
  const moved = editQueue(lib, source, other, 'first');
  assert.deepEqual(
    queueItems(moved).map((q) => q.title),
    ['Other', 'Moon launch'],
  );
  assert.ok(!JSON.stringify(moved).includes(item.summary));
  assert.equal(queueSources(markRead(moved, [item], true), [])[1].entries[0].read, true);
  const removed = editQueue(moved, source, other, 'remove');
  assert.equal(editQueue(removed, source, other, 'first'), removed);
  assert.equal(queueItems(add(removed, other))[1].title, 'Other');
});
test('concurrent queue additions and rule edits merge deterministically on replay', () => {
  const base = empty();
  const { states } = applyDocument(new Map(), null, base, { clientID: 1 });
  const updates = [item, other].map((article, i) => {
    let lib = editQueue({}, source, article, 'add');
    if (i) lib = saveGroup(lib, rule, false, null);
    return applyDocument(
      states,
      base,
      { ...base, web: { ...base.web, feedLibrary: lib } },
      { clientID: i + 2 },
    ).updates;
  });
  const project = (order) =>
    projectBuckets(order.reduce((s, i) => mergeUpdates(s, updates[i]), states)).doc.web.feedLibrary;
  const a = project([0, 1, 0]),
    b = project([1, 0, 1]);
  assert.deepEqual(queueItems(a), queueItems(b));
  assert.equal(queueItems(a).length, 2);
  assert.deepEqual(monitors(foldersOf(b))({ item }), ['Lunar']);
});
