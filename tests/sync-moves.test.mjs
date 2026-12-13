// Block moves on Pages with concurrent edits on another device (src/sync-moves.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import {empty, withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {applyDocument, mergeUpdates, mergeReceived, projectBuckets, openBucket} from '../src/sync-buckets.mjs';
import {blockPermutation, MAX_MOVES, MOVES} from '../src/sync-moves.mjs';
import {initializeOutbox, recordLocal, receiveOutbox, receivedProjection} from '../src/sync-outbox-v3.mjs';

const ORIGINAL = 'Alpha one.\n\nBeta two.\n\nGamma three.';
const text = states => projectBuckets(states).doc.tables.bullets.find(n => n.id === 'body').text;
function devices(original = ORIGINAL) {
  const base = withNodes(empty(), [bullet('body', {text: original})]);
  const initial = applyDocument(new Map(), empty(), base, {clientID: 91});
  const edit = (states, before, value, clientID) => {
    const after = structuredClone(before);
    after.tables.bullets.find(n => n.id === 'body').text = value;
    return {...applyDocument(states, before, after, {clientID}), doc: after};
  };
  return {base, initial, edit: (value, clientID) => edit(initial.states, base, value, clientID), editFrom: edit};
}
// Mover (92) and editor (93) were offline together. Each device receives the other's update;
// the editor relocates its own edit, and the mover then receives that relocation.
function exchange(moveTo, editTo, original) {
  const {edit} = devices(original);
  const moved = edit(moveTo, 92), typed = edit(editTo, 93);
  const editor = mergeReceived(typed.states, moved.updates, {own: [93], clientID: 93});
  const mover = mergeReceived(moved.states, typed.updates, {own: [92], clientID: 92});
  assert.deepEqual(mover.updates, {}, 'The mover has nothing of its own to relocate');
  const moverAfter = mergeUpdates(mover.states, editor.updates);
  return {moved, typed, editor, mover, results: [text(editor.states), text(moverAfter)]};
}

test('Only pure reorderings of blank-line blocks count as moves', () => {
  assert.equal(blockPermutation(ORIGINAL, ORIGINAL), null);
  assert.equal(blockPermutation(ORIGINAL, 'Alpha one.\n\nBeta two.\n\nGamma three!'), null);
  assert.equal(blockPermutation('One line', 'line One'), null);
  const plan = blockPermutation(ORIGINAL, 'Gamma three.\n\nAlpha one.\n\nBeta two.');
  assert.deepEqual(plan.moved, [0], 'Only Gamma moved; Alpha and Beta stay');
});

test('An edit inside a moved paragraph follows it in both delivery orders', () => {
  const {results} = exchange('Gamma three.\n\nAlpha one.\n\nBeta two.', 'Alpha one.\n\nBeta two.\n\nGamma three, edited.');
  assert.deepEqual(results, Array(2).fill('Gamma three, edited.\n\nAlpha one.\n\nBeta two.'));
});

test('Deletions, prefixes and suffixes in the moved paragraph reach the moved copy', () => {
  const moveTo = 'Gamma three.\n\nAlpha one.\n\nBeta two.';
  for (const [editTo, expected] of [
    ['Alpha one.\n\nBeta two.\n\nGamma 3.', 'Gamma 3.\n\nAlpha one.\n\nBeta two.'],
    ['Alpha one.\n\nBeta two.\n\nNew Gamma three.', 'New Gamma three.\n\nAlpha one.\n\nBeta two.'],
    ['Alpha one.\n\nBeta two.\n\nGamma three. More.', 'Gamma three. More.\n\nAlpha one.\n\nBeta two.'],
    ['Alpha one.\n\nBeta two.', 'Alpha one.\n\nBeta two.'],
  ]) assert.deepEqual(exchange(moveTo, editTo).results, [expected, expected], editTo);
});

test('Moving down and editing a paragraph that stayed both keep their place', () => {
  assert.deepEqual(exchange('Beta two.\n\nGamma three.\n\nAlpha one.', 'Alpha one, edited.\n\nBeta two.\n\nGamma three.').results,
    Array(2).fill('Beta two.\n\nGamma three.\n\nAlpha one, edited.'));
  assert.deepEqual(exchange('Gamma three.\n\nAlpha one.\n\nBeta two.', 'Alpha one.\n\nBeta two, edited.\n\nGamma three.').results,
    Array(2).fill('Gamma three.\n\nAlpha one.\n\nBeta two, edited.'));
});

test('Repeated paragraphs converge and keep the edit on one whole copy', () => {
  for (const editTo of ['Same.\n\nMiddle.\n\nSame, edited.', 'Same, edited.\n\nMiddle.\n\nSame.']) {
    const {results: [editor, mover]} = exchange('Middle.\n\nSame.\n\nSame.', editTo, 'Same.\n\nMiddle.\n\nSame.');
    assert.equal(editor, mover, 'Both devices converge');
    assert.deepEqual(editor.split('\n\n').sort(), ['Middle.', 'Same, edited.', 'Same.'], editTo);
  }
});

test('A third device converges once the relocation arrives, in any order', () => {
  const {moved, typed, editor} = exchange('Gamma three.\n\nAlpha one.\n\nBeta two.', 'Alpha one.\n\nBeta two.\n\nGamma three, edited.');
  const {initial} = devices(), expected = 'Gamma three, edited.\n\nAlpha one.\n\nBeta two.';
  const orders = [[moved.updates, typed.updates, editor.updates], [editor.updates, typed.updates, moved.updates], [typed.updates, editor.updates, moved.updates]];
  for (const order of orders) {
    const third = order.reduce((states, updates) => mergeReceived(states, updates, {own: [94], clientID: 94}).states, initial.states);
    assert.equal(text(third), expected);
  }
});

test('An editor that cannot relocate keeps every character, as before', () => {
  const {edit} = devices();
  const moved = edit('Gamma three.\n\nAlpha one.\n\nBeta two.', 92), typed = edit('Alpha one.\n\nBeta two.\n\nGamma three, edited.', 93);
  const merged = mergeReceived(typed.states, moved.updates, {own: [], clientID: 93});
  assert.deepEqual(merged.updates, {});
  assert.match(text(merged.states), /edited/);
  assert.equal(text(merged.states), text(mergeUpdates(moved.states, typed.updates)));
});

test('The device outbox queues the relocation after a received move', async () => {
  const {base, initial, edit} = devices();
  const moved = edit('Gamma three.\n\nAlpha one.\n\nBeta two.', 92);
  const values = new Map(), io = {
    async load(kind, ids) { return new Map(ids.flatMap(b => values.has(kind + ':' + b) ? [[b, values.get(kind + ':' + b)]] : [])); },
    put(kind, b, state) { values.set(kind + ':' + b, state); },
  };
  const meta = await initializeOutbox({updates: Object.fromEntries(initial.states), revision: 1}, base, [], false, io);
  const typed = structuredClone(base);
  typed.tables.bullets.find(n => n.id === 'body').text = 'Alpha one.\n\nBeta two.\n\nGamma three, edited.';
  await recordLocal(meta, typed, io);
  assert.equal(meta.pending.length, 1);
  await receiveOutbox(meta, {protocol: 3, revision: 2, updates: moved.updates}, io);
  assert.equal(meta.pending.length, 2, 'The relocation is queued after the original edit');
  const shared = await receivedProjection(meta, io, 'moves-test');
  assert.equal(shared.doc.tables.bullets.find(n => n.id === 'body').text, 'Gamma three, edited.\n\nAlpha one.\n\nBeta two.');
  // The mover receives the editor's edit and relocation and converges.
  const mover = mergeUpdates(mergeUpdates(moved.states, meta.pending[0].updates), meta.pending[1].updates);
  assert.equal(text(mover), 'Gamma three, edited.\n\nAlpha one.\n\nBeta two.');
});

function memory() {
  const values = new Map();
  return {values, async load(kind, ids) { return new Map(ids.flatMap(b => values.has(kind + ':' + b) ? [[b, values.get(kind + ':' + b)]] : [])); },
    put(kind, b, state) { values.set(kind + ':' + b, state); }};
}

test('After a restart the device still relocates edits it made in an earlier session, once', async () => {
  const {base, initial, edit} = devices();
  const moved = edit('Gamma three.\n\nAlpha one.\n\nBeta two.', 92);
  const io = memory(), meta = await initializeOutbox({updates: Object.fromEntries(initial.states), revision: 1}, base, [], false, io);
  const typed = structuredClone(base);
  typed.tables.bullets.find(n => n.id === 'body').text = 'Alpha one.\n\nBeta two.\n\nGamma three, edited.';
  await recordLocal(meta, typed, io);
  // A new app session: a new module instance has a new client id; the outbox metadata persists.
  const restarted = await import('../src/sync-outbox-v3.mjs?restart');
  const saved = structuredClone(meta);
  await restarted.receiveOutbox(saved, {protocol: 3, revision: 2, updates: moved.updates}, io);
  assert.equal(saved.pending.length, 2, 'The relocation is queued after the earlier session\'s edit');
  // The same response delivered again (a retry) relocates nothing more.
  await restarted.receiveOutbox(saved, {protocol: 3, revision: 2, updates: moved.updates}, io);
  assert.equal(saved.pending.length, 2);
  const shared = await restarted.receivedProjection(saved, io, 'moves-restart');
  assert.equal(shared.doc.tables.bullets.find(n => n.id === 'body').text, 'Gamma three, edited.\n\nAlpha one.\n\nBeta two.');
  const server = saved.pending.map(e => e.updates).reduce(mergeUpdates, moved.states);
  assert.equal(text(server), 'Gamma three, edited.\n\nAlpha one.\n\nBeta two.');
});

test('Move records per text stay bounded', () => {
  const {base, initial, editFrom} = devices();
  let states = initial.states, doc = base;
  const orders = ['Gamma three.\n\nAlpha one.\n\nBeta two.', ORIGINAL];
  for (let i = 0; i < MAX_MOVES + 20; i++) ({states, doc} = editFrom(states, doc, orders[i % 2], 92));
  const bucket = [...states].find(([, s]) => { const d = openBucket(s); try { return d.getMap(MOVES).size; } finally { d.destroy(); } });
  const d = openBucket(bucket[1]);
  try { assert.equal(d.getMap(MOVES).size, MAX_MOVES); } finally { d.destroy(); }
  assert.equal(text(states), ORIGINAL);
});
