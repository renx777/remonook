import test from 'node:test';
import assert from 'node:assert/strict';
import { captureReadingNote, readingNotes, uniqueOffset } from '../src/feed-notes.mjs';
import { addBookmark, bookmarksIn, patchBookmark, validateBookmarks } from '../src/bookmarks.mjs';
const empty = { tables: { bullets: [] }, web: {} };
const item = { url: 'https://example.com/news#a', title: 'News' };
test('capture creates an ordinary bookmark, linked quote and nested thought once', () => {
  const doc = captureReadingNote(empty, item, 'line one\nline two', 'thought');
  const [book] = bookmarksIn(doc);
  validateBookmarks(doc.web);
  assert.equal(book.title, item.title);
  const [quote, note] = readingNotes(doc, book.id);
  assert.equal(quote.parentId, doc.web.bookmarkNoteRoots[book.id]);
  assert.equal(note.parentId, quote.id);
  assert.equal(doc.web.bookmarkSources[note.id].url, 'https://example.com/news');
  assert.equal(captureReadingNote(doc, item, quote.text, 'thought'), doc);
  const again = captureReadingNote(doc, item, quote.text, 'another thought');
  assert.equal(readingNotes(again, book.id).length, 3);
  assert.equal(empty.tables.bullets.length, 0);
});
test('capture respects custom titles and never fabricates a snapshot anchor', () => {
  const { bookmark, doc } = addBookmark(empty, item.url);
  const existing = patchBookmark(doc, bookmark.id, { title: 'Edited', snapshotHash: 'b'.repeat(64) });
  const next = captureReadingNote(existing, item, '', 'standalone');
  assert.equal(bookmarksIn(next).length, 1);
  assert.equal(bookmarksIn(next)[0].title, 'Edited');
  const [note] = readingNotes(next, bookmark.id);
  assert.equal(next.web.bookmarkSources[note.id].snapshotHash, undefined);
  assert.equal(captureReadingNote(next, item, '', 'standalone'), next);
  assert.deepEqual(readingNotes({ ...next, tables: { bullets: [] } }, bookmark.id), []);
  assert.throws(() => captureReadingNote(next, item, ' ', ' '));
  assert.throws(() => captureReadingNote(next, item, 'x'.repeat(8001), ''));
});
test('only unambiguous passages are restored', () => {
  assert.equal(uniqueOffset('start\nend', 'start\nen'), 0);
  assert.equal(uniqueOffset('abababa', 'aba'), -1);
  assert.equal(uniqueOffset('new', 'old'), -1);
});
