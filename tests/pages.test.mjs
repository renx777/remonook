import test from 'node:test';
import assert from 'node:assert/strict';
import {archive, empty, parseArchive, withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {snapshotIndex} from '../src/outline-snapshot.mjs';
import {makePage, pageScope} from '../src/pages.mjs';
import {applyDocument, mergeUpdates, projectBuckets} from '../src/sync-buckets.mjs';
import {instantiateNoteTemplate, saveNoteTemplate} from '../src/note-templates.mjs';

function fixture() {
  const existing = [bullet('shelf', {text: 'Projects'}), bullet('outline', {parentId: 'shelf', text: 'Outline'})];
  const ids = ['page', 'body'];
  const {id, nodes} = makePage(existing, snapshotIndex(existing), 'shelf', () => ids.shift());
  assert.equal(id, 'page');
  return withNodes(empty(), nodes.map(node => node.id==='body' ? {...node, text:'# First\n\nA paragraph.\n\n# Last'} : node));
}

test('Pages keep title and body together in a full backup and resolve body search results to the Page', async () => {
  const original = fixture();
  const {doc} = await parseArchive(await archive(original, new Map()));
  const idx = snapshotIndex(doc.tables.bullets);
  assert.deepEqual(idx.children.get('shelf').map(node => node.id), ['outline', 'page']);
  assert.equal(idx.byId.get('page').pageRole, 'page');
  assert.equal(idx.byId.get('body').pageRole, 'body');
  assert.equal(idx.byId.get('body').text, '# First\n\nA paragraph.\n\n# Last');
  assert.equal(pageScope(idx, 'body'), 'page');
  await assert.rejects(archive(original, new Map(), true), /Pages require a full RemoNook backup/);
});

test('Concurrent page changes merge through the existing bullet text CRDT', () => {
  const original = fixture();
  const initial = applyDocument(new Map(), empty(), original, {clientID: 81});
  const edit = (find, replacement, clientID) => {
    const changed = structuredClone(original);
    const body = changed.tables.bullets.find(node => node.id==='body');
    body.text = body.text.replace(find, replacement);
    return applyDocument(initial.states, original, changed, {clientID});
  };
  const a = edit('First','Getting started',82);
  const b = edit('Last','Appendix',83);
  for (const state of [mergeUpdates(a.states,b.updates),mergeUpdates(b.states,a.updates)]) {
    const {doc} = projectBuckets(state);
    assert.equal(doc.tables.bullets.find(node=>node.id==='body').text, '# Getting started\n\nA paragraph.\n\n# Appendix');
    assert.equal(doc.tables.bullets.find(node=>node.id==='page').pageRole, 'page');
  }
});

test('Text-only page templates retain the Page type and body', () => {
  const original = fixture();
  let id = 0;
  const make = () => 'template-' + (++id);
  const saved = saveNoteTemplate(original, 'page', 'Project document', make);
  const result = instantiateNoteTemplate(saved.doc, saved.id, 'shelf', {}, make);
  const idx = snapshotIndex(result.doc.tables.bullets);
  assert.equal(idx.byId.get(result.id).pageRole, 'page');
  assert.equal(idx.children.get(result.id)[0].pageRole, 'body');
  assert.equal(idx.children.get(result.id)[0].text, '# First\n\nA paragraph.\n\n# Last');
});
