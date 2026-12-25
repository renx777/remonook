// Kanban board helpers layered on top of Traits, Smart Collections and boardColumns.
// Pure ESM so Node tests and browser components share identical ordering and mutations.
import { bullet, uuid } from './domain.mjs';
import { withNodes } from './workspace-nodes.mjs';
import { snapshotIndex } from './outline-snapshot.mjs';
import { boardColumns, setNoteTrait, setTraitView, traitView } from './traits-block.mjs';

export const DEFAULT_KANBAN_KEY = 'Status';
export const DEFAULT_KANBAN_COLUMNS = ['To do', 'In progress', 'Done'];

const STATUS_KEYS = ['status', 'stage', 'state', 'phase', 'column', 'progress', 'priority'];

const WORKFLOW_ORDER = [
  ['backlog', 'icebox', 'inbox', 'someday', 'idea', 'ideas', 'triage'],
  ['to do', 'todo', 'planned', 'queued', 'up next', 'next', 'watchlist', 'to watch', 'to read', 'wishlist', 'open', 'new'],
  ['in progress', 'doing', 'active', 'working', 'started', 'watching', 'reading', 'playing', 'listening', 'ongoing'],
  ['review', 'in review', 'testing', 'qa', 'waiting', 'on hold', 'paused'],
  ['blocked', 'stuck', 'urgent'],
  ['done', 'completed', 'complete', 'finished', 'shipped', 'watched', 'read', 'resolved', 'closed'],
  ['archived', 'dropped', 'cancelled', 'canceled', 'won\'t do'],
];

const orderIndex = (label) => {
  const norm = String(label || '').trim().toLocaleLowerCase();
  if (!norm) return WORKFLOW_ORDER.length + 1;
  const at = WORKFLOW_ORDER.findIndex(group => group.includes(norm));
  return at >= 0 ? at : WORKFLOW_ORDER.length;
};

/** Classify a column label into a quiet visual accent tone for status dots. */
export function columnTone(label) {
  const norm = String(label || '').trim().toLocaleLowerCase();
  if (!norm) return 'none';
  if (['done', 'completed', 'complete', 'finished', 'shipped', 'watched', 'read', 'resolved', 'closed'].includes(norm)) return 'done';
  if (['in progress', 'doing', 'active', 'working', 'started', 'watching', 'reading', 'playing', 'listening', 'ongoing'].includes(norm)) return 'active';
  if (['review', 'in review', 'testing', 'qa', 'waiting', 'on hold', 'paused'].includes(norm)) return 'review';
  if (['blocked', 'stuck', 'urgent'].includes(norm)) return 'blocked';
  return 'todo';
}

/** Pick the best trait key for Kanban columns: saved boardKey, group, Status-like trait, else first available. */
export function preferredBoardKey(available, view) {
  const list = Array.isArray(available) ? available.filter(Boolean) : [];
  if (view?.boardKey) {
    const exact = list.find(k => k.toLocaleLowerCase() === String(view.boardKey).toLocaleLowerCase());
    return exact || String(view.boardKey);
  }
  if (view?.group) {
    const exact = list.find(k => k.toLocaleLowerCase() === String(view.group).toLocaleLowerCase());
    if (exact) return exact;
  }
  for (const candidate of STATUS_KEYS) {
    const match = list.find(k => k.toLocaleLowerCase() === candidate);
    if (match) return match;
  }
  return list[0] || '';
}

/**
 * Compute ordered Kanban columns for a collection.
 * Respects explicit `extra` column ordering first, then workflow order for known status labels,
 * keeps non-empty columns and explicit empty columns, and hides empty "No <key>" unless dragging or sole column.
 */
export function orderedBoardColumns(doc, nodes, key, extra = [], idx = snapshotIndex(doc.tables.bullets), { showEmptyUnassigned = false } = {}) {
  const raw = boardColumns(doc, nodes, key, extra, idx);
  const none = raw.find(c => !c.label) || { label: '', items: [] };
  const named = raw.filter(c => c.label);

  const extraPos = new Map(extra.map((label, i) => [String(label).toLocaleLowerCase(), i]));
  named.sort((a, b) => {
    const ak = a.label.toLocaleLowerCase();
    const bk = b.label.toLocaleLowerCase();
    const ae = extraPos.has(ak);
    const be = extraPos.has(bk);
    if (ae && be) return extraPos.get(ak) - extraPos.get(bk);
    if (ae) return -1;
    if (be) return 1;
    const ao = orderIndex(a.label);
    const bo = orderIndex(b.label);
    if (ao !== bo) return ao - bo;
    return 0;
  });

  if (none.items.length > 0 || showEmptyUnassigned || named.length === 0) {
    return [...named, none];
  }
  return named;
}

/** Initialize a fresh Kanban board with Status -> To do / In progress / Done columns. */
export function setupDefaultBoard(doc, parentId, traitKey = DEFAULT_KANBAN_KEY, columns = DEFAULT_KANBAN_COLUMNS, make = uuid) {
  return setTraitView(doc, parentId, {
    boardKey: traitKey,
    boardExtra: [...columns],
  }, make);
}

/** Add a new card directly inside a Kanban column, setting its column trait value atomically. */
export function addBoardCard(doc, parentId, title, columnKey, columnValue, make = uuid) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return { doc, id: '' };
  const view = traitView(doc, parentId);
  const targetParent = view.source === 'branch' && view.sourceBranch ? view.sourceBranch : parentId;
  if (!doc.tables.bullets.some(n => n.id === targetParent)) {
    throw Error('The collection or source branch was removed.');
  }
  const id = make();
  const siblings = doc.tables.bullets.filter(n => n.parentId === targetParent);
  const position = Math.max(-1, ...siblings.map(n => n.position)) + 1;
  let next = withNodes(doc, [...doc.tables.bullets, bullet(id, { parentId: targetParent, position, text: cleanTitle })]);
  if (columnKey && columnValue) {
    next = setNoteTrait(next, id, columnKey, columnValue, make);
  }
  return { doc: next, id };
}

/** Rename a Kanban column across all cards currently in it and update saved column metadata. */
export function renameBoardColumn(doc, parentId, items, key, oldLabel, newLabel, extra = [], make = uuid) {
  const from = String(oldLabel || '').trim();
  const to = String(newLabel || '').trim().slice(0, 60);
  if (!from || !to || from.toLocaleLowerCase() === to.toLocaleLowerCase()) return doc;

  const fromNorm = from.toLocaleLowerCase();
  const toNorm = to.toLocaleLowerCase();
  let next = doc;
  const idx = snapshotIndex(doc.tables.bullets);
  const inCol = boardColumns(doc, items, key, extra, idx).find(c => c.label.toLocaleLowerCase() === fromNorm)?.items || [];

  for (const node of inCol) {
    next = setNoteTrait(next, node.mirrorSourceId || node.id, key, to, make);
  }

  const nextExtra = [];
  const seen = new Set();
  for (const label of extra) {
    const mapped = label.toLocaleLowerCase() === fromNorm ? to : label;
    const norm = mapped.toLocaleLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      nextExtra.push(mapped);
    }
  }
  if (!seen.has(toNorm) && !inCol.length) nextExtra.push(to);

  if (JSON.stringify(nextExtra) !== JSON.stringify(extra)) {
    next = setTraitView(next, parentId, { boardExtra: nextExtra }, make);
  }
  return next;
}
