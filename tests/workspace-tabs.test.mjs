import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadTabs, openTab, closeTab, closeOthers, closeToRight, duplicateTab, reopenTab, togglePin, moveTab, stepTab, selectIndex, findTab, activeTab, updateActive, freshPane, tabsForStorage, CLOSED_LIMIT} from '../src/workspace-tabs.mjs';

const ids = () => { let n = 0; return () => 'tab-' + (++n); };
const start = () => loadTabs(null, null, () => 'home');

test('upgrading keeps the panes saved before tabs as the first tab', () => {
  const legacy = [{...freshPane(), scope: 'alpha', width: 2000}, {...freshPane('p2'), scope: 'beta'}];
  const state = loadTabs(null, legacy, () => 'first');
  assert.equal(state.tabs.length, 1);
  assert.equal(state.active, 'first');
  assert.deepEqual(state.tabs[0].panes.map(p => p.scope), ['alpha', 'beta']);
  assert.equal(state.tabs[0].panes[0].width, 1600, 'widths are clamped as before');
});

test('corrupt or foreign saved data falls back to one Notes tab', () => {
  for (const saved of [{tabs: 'x'}, {tabs: [{id: 'bad id!', panes: [freshPane()]}]}, {tabs: [{id: 'a', panes: []}]}]) {
    const state = loadTabs(saved, [{id: 'main', scope: 7}], () => 'home');
    assert.deepEqual(state.tabs.map(t => t.id), ['home']);
    assert.equal(state.tabs[0].panes[0].scope, null);
  }
});

test('saved tabs round-trip, pinned first, duplicates dropped, active kept', () => {
  let state = start();
  state = openTab(state, 'alpha', {id: 'a'});
  state = openTab(state, 'beta', {id: 'b'});
  state = togglePin(state, 'b');
  const again = loadTabs(JSON.parse(JSON.stringify({...tabsForStorage(state), tabs: [...state.tabs, state.tabs[0]]})), null);
  assert.deepEqual(again.tabs.map(t => t.id), ['b', 'home', 'a']);
  assert.equal(again.active, 'b');
});

test('new tabs open after the active tab, never among pinned tabs, and can open in the background', () => {
  let state = start();
  state = openTab(state, 'alpha', {id: 'a'});
  state = togglePin(state, 'a');
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'home']);
  state = openTab(state, 'beta', {id: 'b'});
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'b', 'home']);
  state = openTab(state, 'gamma', {id: 'c', background: true});
  assert.equal(state.active, 'b');
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'b', 'c', 'home']);
  assert.equal(findTab(state, 'gamma').id, 'c');
  assert.equal(findTab(state, 'missing'), undefined);
});

test('a tab that is searching does not count as showing its scope', () => {
  let state = openTab(start(), 'alpha', {id: 'a'});
  state = updateActive(state, t => ({...t, panes: t.panes.map(p => ({...p, search: '#idea'}))}));
  assert.equal(findTab(state, 'alpha'), undefined);
});

test('closing moves to the right-hand tab, keeps pinned tabs and never leaves the strip empty', () => {
  const make = ids();
  let state = start();
  state = openTab(state, 'alpha', {id: 'a'});
  state = openTab(state, 'beta', {id: 'b'});
  state = stepTab(state, -1);
  assert.equal(state.active, 'a');
  state = closeTab(state, 'a', make);
  assert.equal(state.active, 'b');
  state = closeTab(state, 'b', make);
  assert.equal(state.active, 'home', 'last tab falls back to the left');
  state = togglePin(state, 'home');
  assert.equal(closeTab(state, 'home', make), state, 'pinned tabs need unpinning first');
  state = togglePin(state, 'home');
  state = closeTab(state, 'home', make);
  assert.deepEqual(state.tabs.map(t => t.id), ['tab-1']);
  assert.equal(activeTab(state).panes[0].scope, null);
});

test('reopen restores the last closed tab with its panes and history', () => {
  let state = openTab(start(), 'alpha', {id: 'a'});
  state = updateActive(state, t => ({...t, panes: [{...t.panes[0], back: [null]}, {...freshPane('p2'), scope: 'beta'}], activePane: 'p2'}));
  state = closeTab(state, 'a', ids());
  state = reopenTab(state);
  assert.equal(state.active, 'a');
  const tab = activeTab(state);
  assert.deepEqual(tab.panes.map(p => p.scope), ['alpha', 'beta']);
  assert.equal(tab.activePane, 'p2');
  assert.deepEqual(tab.panes[0].back, [null]);
  assert.equal(reopenTab(state), state, 'nothing left to reopen');
});

test('close other tabs keeps pinned and active tabs and undoes as one batch', () => {
  let state = start();
  for (const id of ['a', 'b', 'c']) state = openTab(state, id, {id});
  state = togglePin(state, 'a');
  state = closeOthers(state);
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'c']);
  state = reopenTab(state);
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'home', 'b', 'c'], 'each tab goes back to its place');
});

test('a reopened tab returns to its place, and survives a reload with it', () => {
  let state = start();
  for (const id of ['a', 'b', 'c']) state = openTab(state, id, {id});
  state = closeTab(state, 'a', ids());
  state = loadTabs(JSON.parse(JSON.stringify(tabsForStorage(state))), null);
  state = togglePin(state, 'c');
  state = reopenTab(state);
  assert.deepEqual(state.tabs.map(t => t.id), ['c', 'a', 'home', 'b'], 'never among pinned tabs');
  assert.equal(state.active, 'a');
  assert.equal('at' in activeTab(state), false, 'the place is not kept on an open tab');
});

test('close tabs to the right skips pinned tabs, keeps focus sensible and undoes as one batch', () => {
  let state = start();
  for (const id of ['a', 'b', 'c']) state = openTab(state, id, {id});
  assert.deepEqual(state.tabs.map(t => t.id), ['home', 'a', 'b', 'c']);
  state = closeToRight(state, 'a');
  assert.deepEqual(state.tabs.map(t => t.id), ['home', 'a']);
  assert.equal(state.active, 'a', 'the active tab closed, so focus moves to the tab kept');
  assert.equal(closeToRight(state, 'a'), state, 'nothing to the right');
  state = reopenTab(state);
  assert.deepEqual(state.tabs.map(t => t.id), ['home', 'a', 'b', 'c']);
});

test('duplicate opens an unpinned copy with the same place and history right after it', () => {
  let state = openTab(start(), 'alpha', {id: 'a'});
  state = updateActive(state, t => ({...t, panes: [{...t.panes[0], back: [null], collapsed: {x: true}}]}));
  state = togglePin(state, 'a');
  state = duplicateTab(state, 'a', 'copy');
  assert.deepEqual(state.tabs.map(t => t.id), ['a', 'copy', 'home']);
  assert.equal(state.active, 'copy');
  const copy = activeTab(state);
  assert.equal(copy.pinned, undefined);
  assert.deepEqual(copy.panes[0].back, [null]);
  copy.panes[0].collapsed.x = false;
  assert.equal(state.tabs[0].panes[0].collapsed.x, true, 'the copy shares nothing with the original');
});

test('the closed list keeps the last ten actions', () => {
  let state = start();
  for (let i = 0; i < CLOSED_LIMIT + 3; i++) { state = openTab(state, 's' + i, {id: 't' + i}); state = closeTab(state, 't' + i, ids()); }
  assert.equal(state.closed.length, CLOSED_LIMIT);
  assert.equal(state.closed.at(-1)[0].id, 't' + (CLOSED_LIMIT + 2));
});

test('moving stays inside the pinned or unpinned group', () => {
  let state = start();
  for (const id of ['a', 'b', 'c']) state = openTab(state, id, {id});
  state = togglePin(state, 'c');
  assert.deepEqual(state.tabs.map(t => t.id), ['c', 'home', 'a', 'b']);
  assert.deepEqual(moveTab(state, 'b', 0).tabs.map(t => t.id), ['c', 'b', 'home', 'a']);
  assert.deepEqual(moveTab(state, 'c', 3).tabs.map(t => t.id), ['c', 'home', 'a', 'b']);
  assert.deepEqual(moveTab(state, 'home', 99).tabs.map(t => t.id), ['c', 'a', 'b', 'home']);
});

test('Alt+number picks tabs and 9 means the last; stepping wraps', () => {
  let state = start();
  for (const id of ['a', 'b', 'c']) state = openTab(state, id, {id});
  assert.equal(selectIndex(state, 1).active, 'home');
  assert.equal(selectIndex(state, 9).active, 'c');
  assert.equal(selectIndex(state, 7), state);
  assert.equal(stepTab(selectIndex(state, 9), 1).active, 'home');
});

test('an untouched tab can be dropped without filling Recently closed', () => {
  let state = openTab(start(), null, {id: 'blank'});
  state = closeTab(state, 'blank', ids(), false);
  assert.deepEqual(state.tabs.map(t => t.id), ['home']);
  assert.equal(state.closed.length, 0);
});
