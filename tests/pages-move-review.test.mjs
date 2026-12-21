// Independent acceptance tests for PR 220. Run after node scripts/prepare-tests.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {empty, withNodes} from './.build/data.mjs';
import {snapshotIndex} from '../src/outline-snapshot.mjs';
import {makePage} from '../src/pages.mjs';
import {pagePassage, findPagePassage} from '../src/page-passages.mjs';
import {applyDocument, mergeReceived, mergeUpdates, projectBuckets} from '../src/sync-buckets.mjs';

const original = 'Alpha one.\n\nBeta two.\n\nGamma three.';
const gammaFirst = 'Gamma three.\n\nAlpha one.\n\nBeta two.';
const alphaLast = 'Beta two.\n\nGamma three.\n\nAlpha one.';
const body = doc => doc.tables.bullets.find(row => row.id === 'body');
const read = states => body(projectBuckets(states).doc).text;
function setup(text = original) {
  const ids = ['page', 'body'];
  const {nodes} = makePage([], snapshotIndex([]), null, () => ids.shift());
  const doc = withNodes(empty(), nodes);
  body(doc).text = text;
  return {...applyDocument(new Map(), empty(), doc, {clientID:91}), doc};
}
function change(base, text, clientID) {
  const doc = structuredClone(base.doc);
  body(doc).text = text;
  return {...applyDocument(base.states, base.doc, doc, {clientID}), doc};
}
const receive = (states, updates, clientID) => mergeReceived(states, updates, {clientID, own:[clientID]});

test('Same move on two offline devices retains one copy after both repairs and replay', () => {
  const base = setup(), left = change(base, gammaFirst, 92), right = change(base, gammaFirst, 93);
  const a = receive(left.states, right.updates, 92);
  const b = receive(right.states, left.updates, 93);
  const x = receive(a.states, b.updates, 92), y = receive(b.states, a.updates, 93);
  const replay = receive(receive(x.states, right.updates, 92).states, b.updates, 92);
  assert.deepEqual([read(x.states), read(y.states), read(replay.states)], Array(3).fill(gammaFirst));
});

test('Original author with no concurrent edits receives a move without emitting a repair', () => {
  const base = setup(), moved = change(base, alphaLast, 92);
  const arrived = receive(base.states, moved.updates, 91);
  assert.equal(read(arrived.states), alphaLast);
  assert.deepEqual(arrived.updates, {});
});

test('Edit follows a paragraph moved twice before reconnect', () => {
  const base = setup(), first = change(base, gammaFirst, 92), back = change(first, original, 92);
  const typed = change(base, original + '!', 93);
  const result = receive(typed.states, Object.fromEntries(back.states), 93);
  assert.equal(read(result.states), original + '!');
});

test('Two independent edits including emoji survive a move and leave a unique flashcard anchor', () => {
  const base = setup(), move = change(base, gammaFirst, 92);
  const anchor = pagePassage(original, original.indexOf('Gamma'), original.length);
  const a = change(base, original + '🌛', 93), b = change(base, original + '?', 94);
  const x = receive(a.states, move.updates, 93), y = receive(b.states, move.updates, 94);
  const all = [a.updates, b.updates, x.updates, y.updates];
  for (const order of [all, [...all].reverse()]) {
    const result = read(order.reduce(mergeUpdates, move.states));
    assert.match(result, /^Gamma three\.(?:🌛\?|\?🌛)\n\nAlpha one\.\n\nBeta two\.$/u);
    assert.deepEqual(findPagePassage(result, anchor), {start:0, end:12});
  }
});
import {initializeOutbox, recordLocal, receiveOutbox, receivedProjection, claimOutbox} from '../src/sync-outbox-v3.mjs';
test('An edit saved after receiving a repair but before UI adoption survives replay', async () => {
  const base = setup(), moved = change(base, gammaFirst, 92);
  const values = new Map(), io = {
    async load(kind, ids) {
      return new Map(ids.flatMap(b => values.has(kind + ':' + b) ? [[b, values.get(kind + ':' + b)]] : []));
    },
    put(kind, b, state) { values.set(kind + ':' + b, state); },
  };
  const meta = await initializeOutbox({updates: Object.fromEntries(base.states), revision: 1}, base.doc, [], false, io);
  const typed = structuredClone(base.doc);
  body(typed).text = original.replace('three.', 'three, edited.');
  await recordLocal(meta, typed, io);
  claimOutbox(meta);
  const first = meta.inflight.updates;
  await receiveOutbox(meta, {protocol: 3, revision: 2, updates: moved.updates, acked: meta.inflight.operationId}, io);
  assert.equal(meta.pending.length, 1, 'The repair is queued after acknowledging the edit');
  const more = structuredClone(typed);
  body(more).text = body(typed).text.replace('edited.', 'edited more.');
  await recordLocal(meta, more, io, typed);
  const server = [first, ...meta.pending.map(e => e.updates)].reduce(mergeUpdates, moved.states);
  const shared = await receivedProjection(meta, io, 'review-220');
  const expected = gammaFirst.replace('three.', 'three, edited more.');
  assert.deepEqual([read(server), body(shared.doc).text], [expected, expected]);
});
test('concurrent permutations preserve every separate paragraph after replay', () => {
  const permutations = a => a.length
    ? a.flatMap(x => permutations(a.filter(y => y !== x)).map(p => [x, ...p])) : [[]];
  const initial = ['Alpha', 'Beta', 'Gamma', 'Delta'];
  const base = setup(initial.join('\n\n'));
  const orders = permutations(initial);
  const expected = [...initial].sort();
  const failures = {spacing:0, fused:0, content:0, divergence:0};
  const examples = {};
  // Preserve both deterministic tie orders. No production code uses this override.
  const descriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
  try {
    for (const direction of [1, -1]) {
      let id = 1000000;
      Object.defineProperty(crypto, 'randomUUID', {configurable:true, value:() =>
        '00000000-0000-4000-8000-' + String(id += direction).padStart(12, '0')});
      for (const a of orders) for (const b of orders) {
        const left = change(base, a.join('\n\n'), 92);
        const right = change(base, b.join('\n\n'), 93);
        const x = receive(left.states, right.updates, 92);
        const y = receive(right.states, left.updates, 93);
        const s = read(mergeUpdates(x.states, y.updates));
        const t = read(mergeUpdates(y.states, x.updates));
        const again = read(receive(mergeUpdates(x.states, y.updates), right.updates, 92).states);
        if (s === t && s === again && s.split('\n\n').sort().join() === expected.join()) continue;
        const kind = s !== t || s !== again ? 'divergence'
          : initial.some(w => s.split(w).length !== 2) ? 'content'
          : s.trim().split(/\n+/).sort().join() !== expected.join() ? 'fused' : 'spacing';
        failures[kind]++;
        examples[kind] ??= {direction, a, b, s, t, again};
      }
    }
  } finally {
    if (descriptor) Object.defineProperty(crypto, 'randomUUID', descriptor);
    else delete crypto.randomUUID;
  }
  assert.deepEqual(failures, {spacing:0, fused:0, content:0, divergence:0}, JSON.stringify(examples));
});
