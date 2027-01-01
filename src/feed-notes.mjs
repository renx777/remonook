import { addBookmark, bookmarkNote, patchBookmark } from './bookmarks.mjs';

export function readingNotes(doc, bookmarkId) {
  if (!bookmarkId) return [];
  const sources = doc.web.bookmarkSources;
  const linked = doc.tables.bullets
    .filter(
      (n) => sources?.[n.id]?.bookmarkId === bookmarkId && !sources[n.id].feedAction && n.text?.trim(),
    )
    .map((n) => ({ id: n.id, text: n.text, quote: n.id.startsWith('feed-quote-'), parentId: n.parentId }));
  const byParent = new Map();
  const quotes = new Set(linked.filter((n) => n.quote).map((n) => n.id));
  const top = [];
  for (const n of linked) {
    if (n.quote || !quotes.has(n.parentId)) {
      top.push(n);
      continue;
    }
    if (!byParent.has(n.parentId)) byParent.set(n.parentId, []);
    byParent.get(n.parentId).push(n);
  }
  return top.flatMap((n) => [n, ...(byParent.get(n.id) || [])]);
}

// Feed text can differ from a stored article snapshot. Do not invent snapshot offsets.
export function captureReadingNote(doc, item, passage, thought) {
  const quote = passage.trim(),
    note = thought.trim();
  if (!quote && !note) throw Error('Select a passage or write a note.');
  if (quote.length > 8000 || note.length > 4000) throw Error('Choose a shorter passage or note.');
  const result = addBookmark(doc, item.url);
  const book =
    result.doc === doc ? result.bookmark : { ...result.bookmark, title: item.title.slice(0, 1000) };
  let next = result.doc === doc ? doc : patchBookmark(result.doc, book.id, { title: book.title });
  const existing = readingNotes(next, book.id);
  const source = { ...book, snapshotHash: undefined };
  let parent = null;
  if (quote) {
    parent = existing.find((n) => n.quote && n.text === quote)?.id;
    if (!parent) {
      parent = 'feed-quote-' + crypto.randomUUID();
      next = bookmarkNote(next, source, quote, parent);
    }
  }
  if (
    note &&
    !existing.some(
      (n) => !n.quote && n.text === note && n.parentId === (parent || doc.web.bookmarkNoteRoots?.[book.id]),
    )
  ) {
    const id = 'feed-note-' + crypto.randomUUID();
    next = bookmarkNote(next, source, note, id);
    if (parent)
      next = {
        ...next,
        tables: {
          ...next.tables,
          bullets: next.tables.bullets.map((n) => (n.id === id ? { ...n, parentId: parent } : n)),
        },
      };
  }
  return next;
}

// A changed or repeated passage remains available in Notes without guessing its location.
export function uniqueOffset(text, quote) {
  if (!quote) return -1;
  const start = text.indexOf(quote);
  return start >= 0 && text.indexOf(quote, start + 1) < 0 ? start : -1;
}
