import {noteTrait, traitsBlocks} from './traits-block.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';

export const tierGrades = [...'SABCDEF'];
const modifiers = ['+', '', '-'];
export const tierRanks = tierGrades.flatMap(grade => modifiers.map(modifier => grade + modifier));

export function normalizeRank(value) {
  const rank = String(value ?? '').trim().toUpperCase().replace(/＋/g, '+').replace(/[−－]/g, '-');
  return tierRanks.includes(rank) ? rank : '';
}

function itemRank(doc, node, idx) {
  const id = node.mirrorSourceId || node.id;
  // Filled Traits, including Supertag fields, are stored in Traits blocks.
  return traitsBlocks(doc, id, idx).length ? normalizeRank(noteTrait(doc, id, 'Rank', idx)) : '';
}

export function hasRankedItems(doc, items, idx = snapshotIndex(doc.tables.bullets)) {
  return items.some(node => itemRank(doc, node, idx));
}

export function rankedRows(doc, items, idx = snapshotIndex(doc.tables.bullets)) {
  const groups = new Map();
  for (const node of items) {
    const rank = itemRank(doc, node, idx);
    if (!groups.has(rank)) groups.set(rank, []);
    groups.get(rank).push(node);
  }
  return [...tierRanks, ''].filter(rank => groups.has(rank)).map(rank => ({rank, items: groups.get(rank)}));
}
