import test from 'node:test';
import assert from 'node:assert/strict';
import { bullet } from '../src/domain.mjs';
import { empty, withNodes } from './.build/data.mjs';
import { setBulletView, bulletView, childCollectionView, BULLET_VIEWS } from '../src/bullet-views.mjs';
import {
  preferredBoardKey,
  columnTone,
  orderedBoardColumns,
  setupDefaultBoard,
  addBoardCard,
  renameBoardColumn,
} from '../src/kanban.mjs';
import { noteTrait, traitView } from '../src/traits-block.mjs';
import { seed, sharedState, openShared, applyIntent, Y, project } from '../src/sync-crdt.mjs';

function makeProjectDoc() {
  return withNodes(empty(), [
    bullet('proj', { text: 'Roadmap #views', position: 0 }),
    bullet('t1', { parentId: 'proj', text: 'Ship docs', position: 0 }),
    bullet('tr1', { parentId: 't1', text: 'Traits', traitsBlock: true }),
    bullet('tr1s', { parentId: 'tr1', text: 'Status: Done' }),
    bullet('t2', { parentId: 'proj', text: 'Build board', position: 1 }),
    bullet('tr2', { parentId: 't2', text: 'Traits', traitsBlock: true }),
    bullet('tr2s', { parentId: 'tr2', text: 'Status: In progress' }),
    bullet('t3', { parentId: 'proj', text: 'Write tests', position: 2 }),
    bullet('tr3', { parentId: 't3', text: 'Traits', traitsBlock: true }),
    bullet('tr3s', { parentId: 'tr3', text: 'Status: To do' }),
    bullet('t4', { parentId: 'proj', text: 'Polish icons', position: 3 }),
  ]);
}

test('board (Kanban) view is unlocked in BULLET_VIEWS and persists cleanly', () => {
  assert.ok(BULLET_VIEWS.includes('board'));
  const doc = makeProjectDoc();
  const next = setBulletView(doc, 'proj', 'board');
  assert.equal(bulletView(next, 'proj'), 'board');
  assert.deepEqual(childCollectionView(next, 'proj'), {
    enabled: true,
    tierAvailable: false,
    mode: 'board',
  });
});

test('preferredBoardKey prefers explicit boardKey, then group, then Status-like traits', () => {
  assert.equal(preferredBoardKey(['Author', 'Status', 'Year'], {}), 'Status');
  assert.equal(preferredBoardKey(['Author', 'Stage', 'Year'], {}), 'Stage');
  assert.equal(preferredBoardKey(['Author', 'Year'], { group: 'Year' }), 'Year');
  assert.equal(preferredBoardKey(['Author', 'Status'], { boardKey: 'Author' }), 'Author');
  assert.equal(preferredBoardKey(['Author', 'Year'], {}), 'Author');
  assert.equal(preferredBoardKey([], {}), '');
});

test('columnTone classifies status labels consistently', () => {
  assert.equal(columnTone('Done'), 'done');
  assert.equal(columnTone('Completed'), 'done');
  assert.equal(columnTone('In progress'), 'active');
  assert.equal(columnTone('Watching'), 'active');
  assert.equal(columnTone('Review'), 'review');
  assert.equal(columnTone('Blocked'), 'blocked');
  assert.equal(columnTone('To do'), 'todo');
  assert.equal(columnTone(''), 'none');
});

test('orderedBoardColumns orders workflow stages naturally and hides empty unassigned unless requested', () => {
  const doc = makeProjectDoc();
  const items = doc.tables.bullets.filter(n => n.parentId === 'proj');
  const cols = orderedBoardColumns(doc, items, 'Status', []);
  assert.deepEqual(cols.map(c => c.label), ['To do', 'In progress', 'Done', '']);
  assert.deepEqual(cols.map(c => c.items.length), [1, 1, 1, 1]);

  // Without unassigned items, hide empty No Status unless dragging
  const assignedOnly = items.filter(n => n.id !== 't4');
  assert.deepEqual(orderedBoardColumns(doc, assignedOnly, 'Status', []).map(c => c.label), ['To do', 'In progress', 'Done']);
  assert.deepEqual(
    orderedBoardColumns(doc, assignedOnly, 'Status', [], undefined, { showEmptyUnassigned: true }).map(c => c.label),
    ['To do', 'In progress', 'Done', ''],
  );

  // Explicit extra ordering wins
  const custom = orderedBoardColumns(doc, assignedOnly, 'Status', ['Done', 'Review', 'To do']);
  assert.deepEqual(custom.map(c => c.label), ['Done', 'Review', 'To do', 'In progress']);
});

test('setupDefaultBoard and addBoardCard create starter columns and cards with Status trait', () => {
  let idCounter = 0;
  const make = () => 'k' + (++idCounter);
  let doc = withNodes(empty(), [bullet('p', { text: 'Tasks #views' })]);
  doc = setupDefaultBoard(doc, 'p', 'Status', ['To do', 'In progress', 'Done'], make);
  assert.equal(traitView(doc, 'p').boardKey, 'Status');
  assert.deepEqual(traitView(doc, 'p').boardExtra, ['To do', 'In progress', 'Done']);

  const added = addBoardCard(doc, 'p', 'Design landing header', 'Status', 'In progress', make);
  assert.ok(added.id);
  const card = added.doc.tables.bullets.find(n => n.id === added.id);
  assert.equal(card.text, 'Design landing header');
  assert.equal(card.parentId, 'p');
  assert.equal(noteTrait(added.doc, added.id, 'Status'), 'In progress');
});

test('renameBoardColumn updates all cards and saved boardExtra without duplicates', () => {
  let doc = makeProjectDoc();
  doc = setupDefaultBoard(doc, 'proj', 'Status', ['To do', 'In progress', 'Done']);
  const items = doc.tables.bullets.filter(n => n.parentId === 'proj');
  doc = renameBoardColumn(doc, 'proj', items, 'Status', 'In progress', 'Doing', traitView(doc, 'proj').boardExtra);
  assert.equal(noteTrait(doc, 't2', 'Status'), 'Doing');
  assert.deepEqual(traitView(doc, 'proj').boardExtra, ['To do', 'Doing', 'Done']);
});

test('Kanban view selection and card Status move merge through CRDT', () => {
  const doc = makeProjectDoc();
  const initial = seed(doc);
  const state = sharedState(initial);
  const a = openShared(state);
  const b = openShared(state);
  try {
    let seq = 0;
    const make = () => 'rc' + (++seq);
    applyIntent(a, doc, setBulletView(doc, 'proj', 'board'));
    const added = addBoardCard(doc, 'proj', 'Remote card', 'Status', 'To do', make);
    applyIntent(b, doc, added.doc);
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
    const merged = project(a).doc;
    assert.equal(bulletView(merged, 'proj'), 'board');
    assert.equal(noteTrait(merged, added.id, 'Status'), 'To do');
  } finally {
    initial.destroy();
    a.destroy();
    b.destroy();
  }
});
