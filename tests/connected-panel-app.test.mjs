import {test,before,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';

const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','Node','MutationObserver','getComputedStyle','localStorage'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true,writable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let ConnectedProjects,SettingsLayout,createRoot;

before(async()=>{
 await mkdir(new URL('./.build/',import.meta.url),{recursive:true});
 const common={bundle:true,packages:'external',format:'esm',platform:'node',jsx:'automatic',loader:{'.css':'empty'}};
 await build({...common,entryPoints:['src/ConnectedProjects.tsx'],outfile:'tests/.build/connected-projects.mjs'});
 await build({...common,entryPoints:['src/SettingsLayout.tsx'],outfile:'tests/.build/connected-settings-layout.mjs'});
 ConnectedProjects=(await import('./.build/connected-projects.mjs')).default;
 SettingsLayout=(await import('./.build/connected-settings-layout.mjs')).SettingsLayout;
 ({createRoot}=await import('react-dom/client'));
});

const mounted=new Set();
async function render(element){
 const host=document.createElement('div');document.body.append(host);
 const root=createRoot(host);
 await act(async()=>root.render(element));
 const view={host,root,unmount:async()=>{if(!mounted.delete(view))return;await act(async()=>root.unmount());host.remove();}};
 mounted.add(view);
 return view;
}
// A failed assertion must not leave a mounted panel (and its one-minute timer) keeping the process alive.
afterEach(async()=>{for(const view of [...mounted])await view.unmount();});
const click=el=>act(async()=>{assert.ok(el,'element exists');el.click();});
const choose=(select,value)=>act(async()=>{select.value=value;select.dispatchEvent(new window.Event('change',{bubbles:true}));});

test('the preview reads the synthetic examples and writes nothing', async () => {
 const writes=[],original={fetch:globalThis.fetch};
 globalThis.fetch=()=>{writes.push('fetch');throw Error('No network in the preview');};
 // JSDOM's Storage does not route calls through a patched setItem, so check what is stored instead.
 const storage=window.localStorage;
 storage.clear();
 try{
  const view=await render(React.createElement(ConnectedProjects));
  const text=()=>view.host.textContent;
  assert.match(text(),/Preview · Synthetic data/);
  // The desk example opens first (decision F2).
  assert.match(text(),/RN2 \(Agent desk\)/);
  await choose(view.host.querySelectorAll('select')[0],'repository');
  assert.match(text(),/example-org\/example-repo · REMONOOK\/1/);
  assert.match(text(),/awaiting takeover/);
  assert.match(text(),/owner declared as writer\/demo/);
  const tabs=[...view.host.querySelectorAll('[role="tab"]')];
  assert.deepEqual(tabs.map(t=>t.getAttribute('aria-selected')),['true','false']);
  await click(tabs[1]);
  assert.match(text(),/Competing|Unverified contributor/);
  assert.match(text(),/awaits TAKEOVER/);
  // The hostile comment is plain text: no element, script or javascript: link was created from it.
  assert.equal(view.host.querySelector('img,script,iframe'),null);
  assert.ok([...view.host.querySelectorAll('a')].every(a=>a.href.startsWith('https://github.com/example-org/example-repo/')&&a.rel.includes('noopener')));
  // Back to the desk example, then the HARNESS/1 placeholder.
  await choose(view.host.querySelectorAll('select')[0],'desk');
  assert.match(text(),/RN2 \(Agent desk\)/);
  assert.match(text(),/task state only/);
  await choose(view.host.querySelectorAll('select')[0],'repository');
  await choose(view.host.querySelectorAll('select')[1],'harness-1');
  assert.match(text(),/HARNESS\/1/);
  await click(view.host.querySelectorAll('[role="tab"]')[1]);
  assert.match(text(),/not supported yet/);
  await view.unmount();
  assert.deepEqual(writes,[]);
  assert.deepEqual(Object.keys(storage),[]);
 }finally{globalThis.fetch=original.fetch;storage.clear();}
});

test('Settings lists Connected Projects only when the build allows it', async () => {
 const props={panel:'appearance',list:true,onPanel(){},onList(){},native:false,mobile:false,supertags:true,children:null};
 const off=await render(React.createElement(SettingsLayout,props));
 assert.ok(!off.host.textContent.includes('Connected Projects'));
 await off.unmount();
 const on=await render(React.createElement(SettingsLayout,{...props,connectedProjects:true}));
 assert.ok(on.host.textContent.includes('Connected Projects'));
 await on.unmount();
});

test('the live desk is read from this account\'s notes; only the desk choice is kept, on this device', async () => {
 const {workspace,pagesEvents}=await import('./fixtures/connected-desk.mjs');
 const writes=[],original=globalThis.fetch;
 globalThis.fetch=()=>{writes.push('fetch');throw Error('No network');};
 // JSDOM's Storage does not reliably route calls through a patched setItem, so compare what is stored instead.
 const storage=window.localStorage;
 storage.clear();
 const stored=()=>Object.keys(storage).sort();
 try{
  // The usual layout (Agent desk → Session messages) is one desk: chosen automatically, with no picker.
  let nodes=workspace({events:pagesEvents}).map(n=>Object.freeze(n));
  const view=await render(React.createElement(ConnectedProjects,{nodes}));
  const text=()=>view.host.textContent;
  assert.match(text(),/Preview · Read-only · Your notes/);
  assert.match(text(),/2026-12-12-pages-advanced · active · owner declared as opus\/pages/);
  assert.match(text(),/read from this device’s copy of your notes/);
  assert.ok(!/Several desks found/.test(text()));
  assert.equal(view.host.querySelectorAll('select').length,1,'no desk picker');
  // New events elsewhere (another device or an agent through MCP) show up without reloading.
  nodes=[...nodes,Object.freeze({...nodes.find(n=>n.id==='ev3'),id:'ev4',position:3,text:'RN2 '+JSON.stringify({at:'2026-12-12T10:00:00Z',from:'opus/pages',to:'team',kind:'BLOCKED',next:'Wait for review.',text:'Blocked on review.'})})];
  await act(async()=>view.root.render(React.createElement(ConnectedProjects,{nodes})));
  assert.match(text(),/2026-12-12-pages-advanced · blocked/);
  await view.unmount();
  assert.deepEqual(stored(),[],'nothing is stored when only one desk exists');
  const {bullet}=await import('../src/domain.mjs');
  // A new empty desk elsewhere (seen on staging) doesn't displace the real one: the real desk stays open,
  // the picker appears, and choosing the empty desk says it is empty instead of listing the roster as missing.
  const withEmpty=await render(React.createElement(ConnectedProjects,{nodes:[...workspace({events:pagesEvents}),bullet('elsewhere',{text:'Session messages'})]}));
  assert.ok(!/Several desks found/.test(withEmpty.host.textContent));
  assert.match(withEmpty.host.textContent,/2026-12-12-pages-advanced · active/);
  assert.equal(withEmpty.host.querySelectorAll('select')[1].value,'sm');
  assert.deepEqual(stored(),[],'the default is not stored');
  await choose(withEmpty.host.querySelectorAll('select')[1],'elsewhere');
  assert.match(withEmpty.host.textContent,/This desk has no threads yet/);
  assert.ok(!/missing/.test(withEmpty.host.textContent));
  await withEmpty.unmount();
  storage.clear();
  // Two desks that both have threads: the user picks one, and only that choice is stored locally.
  const two=await render(React.createElement(ConnectedProjects,{nodes:[...workspace({events:pagesEvents}),bullet('elsewhere',{text:'Agent desk'}),bullet('elsewhere-thread',{text:'2026-12-12-harness-adoption · Harness',parentId:'elsewhere'})]}));
  assert.match(two.host.textContent,/Several desks found/);
  await choose([...two.host.querySelectorAll('select')][1],'sm');
  assert.match(two.host.textContent,/owner declared as opus\/pages/);
  assert.deepEqual(stored(),['remo-connected-desk']);
  assert.equal(storage.getItem('remo-connected-desk'),'sm');
  await two.unmount();
  // Opened before the workspace has loaded: synthetic first, then the live desk once the notes arrive.
  const late=await render(React.createElement(ConnectedProjects,{nodes:null}));
  assert.match(late.host.textContent,/Preview · Synthetic data/);
  await act(async()=>late.root.render(React.createElement(ConnectedProjects,{nodes:workspace({events:pagesEvents})})));
  assert.match(late.host.textContent,/Preview · Read-only · Your notes/);
  await late.unmount();
  // Without a desk the panel says so plainly, and the synthetic examples are still there.
  const none=await render(React.createElement(ConnectedProjects,{nodes:[]}));
  assert.match(none.host.textContent,/No “Session messages” or “Agent desk” bullet/);
  assert.ok([...none.host.querySelectorAll('option')].some(o=>/Example Agent desk \(synthetic\)/.test(o.textContent)));
  await none.unmount();
  assert.deepEqual(stored(),['remo-connected-desk']);
  assert.deepEqual(writes,[]);
 }finally{globalThis.fetch=original;storage.clear();}
});
