import { addBookmark, patchBookmark, bookmarkNote } from './bookmarks.mjs';
import { bullet, index, uuid } from './domain.mjs';
import { readingNotes } from './feed-notes.mjs';
import { makePage, isPage } from './pages.mjs';
import { isPinned, pinPresentation, setPinned } from './pinboard.mjs';
import { noteTrait, setNoteTrait } from './traits-block.mjs';
import { youtubeRef, videoLink } from './youtube.mjs';
import { withNodes } from './workspace-nodes.mjs';

function source(doc, item) {
  const result = addBookmark(doc, item.url);
  const book =
    result.doc === doc ? result.bookmark : { ...result.bookmark, title: item.title.slice(0, 1000) };
  return {
    doc: result.doc === doc ? doc : patchBookmark(result.doc, book.id, { title: book.title }),
    book,
  };
}

// Resolve live destinations only. A moved note keeps its link, a deleted one can be recreated.
export function feedTargets(doc, bookId, url) {
  const video = youtubeRef(url)?.video;
  const links = doc.web.bookmarkSources;
  const targets = { page: '', pin: '', pinned: false, video: '', videoId: video || '' };
  if (!links) return targets;
  for (const node of doc.tables.bullets) {
    const link = links[node.id];
    if (!link?.feedAction) continue;
    if (
      video &&
      link.feedAction === 'video' &&
      youtubeRef(link.url)?.video === video &&
      youtubeRef(noteTrait(doc, node.id, 'YouTube'))?.video === video
    )
      targets.video = node.id;
    if (!bookId || link.bookmarkId !== bookId) continue;
    if (link.feedAction === 'page' && isPage(node)) targets.page = node.id;
    if (link.feedAction === 'pin') {
      targets.pin = node.id;
      targets.pinned = isPinned(node) && !pinPresentation(doc, node.id).archived;
    }
  }
  return targets;
}
export function sendFeedItem(current, item, publisher, action) {
  const { doc, book } = source(current, item);
  const targets = feedTargets(doc, book.id, item.url);
  if (action === 'video' && !targets.videoId) throw Error('This item has no YouTube video.');
  if (!['page', 'pin', 'video'].includes(action)) throw Error('Unknown destination.');
  const existing = targets[action];
  if (existing)
    return {
      doc: action === 'pin' && !targets.pinned ? setPinned(current, existing, true) : current,
      id: existing,
    };
  const nodes = doc.tables.bullets;
  const title = book.title || item.title || book.url;
  let id, updated;
  if (action === 'page') {
    const page = makePage(nodes, index(nodes), null);
    id = page.id;
    const clips = readingNotes(doc, book.id).map((n) => (n.quote ? '“' + n.text + '”' : n.text));
    const text = [book.url, ...(clips.length ? clips : [item.summary])].filter(Boolean).join('\n\n');
    updated = page.nodes.map((n) =>
      n.id === id ? { ...n, text: title } : n.parentId === id ? { ...n, text } : n,
    );
  } else {
    id = uuid();
    const position = nodes.reduce((max, n) => (n.parentId ? max : Math.max(max, n.position)), -1) + 1;
    updated = [...nodes, bullet(id, { position, text: title })];
    if (action === 'pin') updated.push(bullet(uuid(), { parentId: id, text: book.url }));
  }
  const link = { bookmarkId: book.id, url: book.url, title, feedAction: action };
  let next = withNodes(
    { ...doc, web: { ...doc.web, bookmarkSources: { ...doc.web.bookmarkSources, [id]: link } } },
    updated,
  );
  if (action === 'pin') next = setPinned(next, id, true);
  if (action === 'video') {
    next = setNoteTrait(next, id, 'YouTube', videoLink(targets.videoId, youtubeRef(item.url)?.start));
    next = setNoteTrait(next, id, 'Status', 'To watch');
    if (publisher) next = setNoteTrait(next, id, 'Channel', publisher);
    if (item.thumbnail) next = setNoteTrait(next, id, 'Cover', item.thumbnail);
  }
  return { doc: next, id };
}
export function studyPassage(current, item, prompt, passage) {
  const question = prompt.trim(),
    answer = passage.trim();
  if (!question || !answer || question.length > 600 || answer.length > 4000)
    throw Error('Enter a question and an answer of up to 4,000 characters.');
  const { doc, book } = source(current, item);
  const nodes = doc.tables.bullets;
  const links = doc.web.bookmarkSources;
  const existing = nodes.find(
    (n) =>
      n.kind === 'QUESTION' &&
      n.text === question &&
      links?.[n.id]?.bookmarkId === book.id &&
      nodes.some((c) => c.parentId === n.id && c.text === answer),
  );
  if (existing) return current;
  const id = uuid();
  const next = bookmarkNote(doc, { ...book, snapshotHash: undefined }, question, id, {
    feedAction: 'card',
  });
  return withNodes(next, [
    ...next.tables.bullets.map((n) => (n.id === id ? { ...n, kind: 'QUESTION' } : n)),
    bullet(uuid(), { parentId: id, text: answer }),
  ]);
}
