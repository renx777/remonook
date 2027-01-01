import {bullet, move, uuid} from './domain.mjs';
import {readPageCardSource} from './page-passages.mjs';

export const pageFontSizes = [14, 16, 18, 20, 22, 24, 26, 28];
export const resolvePageFontSize = size => pageFontSizes.includes(size) ? size : 18;

export const isPage = node => node?.pageRole === 'page';
export const isPageBody = node => node?.pageRole === 'body';

export function pageScope(index, id) {
  const node = index.byId.get(id);
  if (isPageBody(node) && isPage(index.byId.get(node.parentId))) return node.parentId;
  return id;
}

export function makePage(nodes, index, parentId, make = uuid) {
  const id = make();
  const owner = index.byId.get(parentId);
  const parent = owner?.mirrorSourceId || owner?.id || null;
  const next = move([...nodes, bullet(id, {text: 'Untitled page', pageRole: 'page'})],
    id, parent, (index.children.get(parent) || []).length);
  return {id, nodes: [...next, bullet(make(), {parentId: id, pageRole: 'body'})]};
}

/** A normal study card, nested beneath the page with a reference to the quoted passage. */
export function pageFlashcard(nodes, index, pageId, id, question, passage) {
  const pageCardSource = JSON.stringify({pageId, ...passage});
  const source = readPageCardSource(pageCardSource);
  const prompt = question.trim();
  const page = index.byId.get(pageId);
  if (!isPage(page) || !(index.children.get(pageId) || []).some(isPageBody)) throw Error('The source page is unavailable.');
  if (!prompt || prompt.length > 600 || !source || source.pageId !== pageId) throw Error('Enter a question and select up to 4,000 characters.');
  const existing = index.byId.get(id);
  if (existing) {
    if (existing.kind !== 'QUESTION' || existing.parentId !== pageId || existing.pageCardSource !== pageCardSource ||
        existing.text !== prompt || !(index.children.get(id) || []).some(child => child.text === source.exact))
      throw Error('This flashcard already exists. Reopen it to make further edits.');
    return nodes;
  }
  const next = move([...nodes, bullet(id, {text: prompt, kind: 'QUESTION', pageCardSource})],
    id, pageId, (index.children.get(pageId) || []).length);
  return [...next, bullet(uuid(), {parentId: id, text: source.exact})];
}

// The library is a projection of live notes. No separately persisted copies.
export function pageDirectory(nodes, index, times = {}) {
  const rows = [];
  for (const page of nodes) {
    if (!isPage(page) || page.mirrorSourceId) continue;
    const body = index.children.get(page.id)?.find(isPageBody);
    if (!body) continue;
    const seen = new Set([page.id]), path = [];
    for (let p = index.byId.get(page.parentId); p && !seen.has(p.id); p = index.byId.get(p.parentId)) {
      seen.add(p.id);
      if (p.text && !isPageBody(p)) path.push(p.text.split('\n')[0].slice(0,100));
    }
    rows.push({id:page.id, title:page.text.trim() || 'Untitled page', path:path.reverse().join(' › ') || 'Notes',
      body:body.text, updated:Math.max(times[page.id]?.updatedAt || 0,times[body.id]?.updatedAt || 0)});
  }
  return rows.sort((a,b)=>b.updated-a.updated || a.title.localeCompare(b.title));
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined,{granularity:'word'}) : null;
const blockWords = new WeakMap();
export function pageBlockWords(block, text) {
  if (blockWords.has(block)) return blockWords.get(block);
  let count = 0;
  if (segmenter) {
    for (const part of segmenter.segment(text)) if (part.isWordLike) count++;
  } else count = text.match(/\S+/gu)?.length ?? 0;
  blockWords.set(block,count);
  return count;
}
