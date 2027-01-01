import { test } from 'node:test';
import assert from 'node:assert/strict';
import { empty } from './.build/data.mjs';
import { captureReadingNote, readingNotes } from '../src/feed-notes.mjs';
import { feedTargets, sendFeedItem, studyPassage } from '../src/feed-learning.mjs';
import { bookmarksIn, validateBookmarks } from '../src/bookmarks.mjs';
import { pinnedNotes, setPinned } from '../src/pinboard.mjs';
import { noteTrait } from '../src/traits-block.mjs';
import { validate } from '../src/domain.mjs';
import { applyDocument, projectBuckets } from '../src/sync-buckets.mjs';

const item = { url: 'https://example.org/story', title: 'Science', summary: 'News excerpt' };
const send = (doc, action) => sendFeedItem(doc, item, 'News', action);
test('Pages snapshot the highlights and thoughts in context, keep user edits and preserve the source', () => {
  const base = captureReadingNote(empty(), item, 'Two moons', 'Research');
  const { doc, id } = send(base, 'page');
  const body = doc.tables.bullets.find((n) => n.parentId === id);
  assert.equal(body.text, item.url + '\n\n“Two moons”\n\nResearch');
  body.text = 'New text';
  assert.equal(send(doc, 'page').doc, doc);
  assert.equal(readingNotes(doc, bookmarksIn(doc)[0].id).length, 2);
  assert.equal(
    send(empty(), 'page').doc.tables.bullets.find((n) => n.pageRole === 'body').text,
    item.url + '\n\nNews excerpt',
  );
});
test('pinning a linked source preserves other notes and reuses the original after unpin', () => {
  const { doc, id } = send(empty(), 'pin');
  assert.ok(pinnedNotes(doc).some((n) => n.id === id));
  assert.equal(doc.tables.bullets.find((n) => n.parentId === id).text, item.url);
  const restored = send(setPinned(doc, id, false), 'pin');
  assert.equal(restored.id, id);
  assert.equal(pinnedNotes(restored.doc).length, 1);
});
test('passage makes a linked active study card once and survives a bucket roundtrip with pin and page', () => {
  const next = studyPassage(empty(), item, ' Question? ', ' Answer ');
  assert.equal(studyPassage(next, item, 'Question?', 'Answer'), next);
  const doc = send(send(next, 'pin').doc, 'page').doc;
  const restored = projectBuckets(applyDocument(new Map(), null, doc).states).doc;
  validate(restored.tables.bullets);
  validateBookmarks(restored.web);
  const [book] = bookmarksIn(restored);
  const card = restored.tables.cards.find((c) => c.question === 'Question?');
  assert.equal(card.answer, 'Answer');
  assert.equal(card.state, 'ACTIVE');
  assert.equal(restored.web.bookmarkSources[card.id].bookmarkId, book.id);
  assert.ok(feedTargets(restored, book.id, item.url).page);
  assert.equal(feedTargets(restored, book.id, item.url).pinned, true);
  assert.deepEqual(readingNotes(restored, book.id), []);
  assert.throws(() => studyPassage(next, item, '', 'Answer'));
  assert.throws(() => studyPassage(next, item, 'Question', 'x'.repeat(4001)));
});
test('YouTube lesson uses the normal traits without API access and reopens across URL variants', () => {
  const link = { ...item, url: 'https://youtu.be/jNQXAC9IVRw' };
  const { doc, id } = sendFeedItem(empty(), link, 'Publisher', 'video');
  const url = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
  assert.equal(noteTrait(doc, id, 'YouTube'), url);
  assert.equal(noteTrait(doc, id, 'Status'), 'To watch');
  assert.equal(noteTrait(doc, id, 'Channel'), 'Publisher');
  assert.equal(sendFeedItem(doc, { ...link, url }, 'Publisher', 'video').doc, doc);
  assert.throws(() => send(doc, 'video'));
});
