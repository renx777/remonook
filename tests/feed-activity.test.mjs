import test from 'node:test';
import assert from 'node:assert/strict';
import { readingStats, speechParts } from '../src/feed-activity.mjs';
const now = new Date(2026, 11, 26, 9).getTime();
test('local calendar boundaries, grouping, reversals and queue isolation', () => {
  const lib = {
    'r:https://a.example/story': now - 86400000,
    'r:https://a.example/story?utm_campaign=1': now,
    'r:https://b.example/': -now,
    'r:https://c.example/': new Date(2026, 11, 20).getTime(),
    'r:https://d.example/': new Date(2026, 11, 19, 23, 59).getTime(),
    'r:https://e.example/': now + 1,
    'r:https://f.example/': 1,
    'q:https://g.example/': now,
    'r:invalid': now,
  };
  const stats = readingStats(lib, now);
  assert.equal(stats.total, 2);
  assert.equal(stats.active, 2);
  assert.deepEqual(
    stats.days.map((d) => d.count),
    [1, 0, 0, 0, 0, 0, 1],
  );
  assert.equal(readingStats(lib, now, 30).total, 3);
});
test('speech keeps paragraphs and Unicode intact in short passages', () => {
  const chunks = speechParts([' One.  Two. ', '', 'hello '.repeat(300), '🍊'.repeat(200)]);
  assert.equal(chunks[0], 'One. Two.');
  assert.ok(chunks.every((c) => c.length <= 180 && c.isWellFormed()));
  assert.equal(chunks.slice(1).join('').replaceAll(' ', ''), 'hello'.repeat(300) + '🍊'.repeat(200));
});
