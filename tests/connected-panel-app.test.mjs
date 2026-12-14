import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import React,{act} from 'react';

const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','Node','MutationObserver','getComputedStyle'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true,writable:true});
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

async function render(element){
 const host=document.createElement('div');document.body.append(host);
 const root=createRoot(host);
 await act(async()=>root.render(element));
 return {host,root,unmount:async()=>{await act(async()=>root.unmount());host.remove();}};
}
const click=el=>act(async()=>{assert.ok(el,'element exists');el.click();});
const choose=(select,value)=>act(async()=>{select.value=value;select.dispatchEvent(new window.Event('change',{bubbles:true}));});

test('the preview reads the synthetic examples and writes nothing', async () => {
 const writes=[],original={fetch:globalThis.fetch};
 globalThis.fetch=()=>{writes.push('fetch');throw Error('No network in the preview');};
 const storage=window.localStorage,setItem=storage.setItem.bind(storage);
 storage.setItem=(k,v)=>{writes.push('localStorage:'+k);setItem(k,v);};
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
 }finally{globalThis.fetch=original.fetch;storage.setItem=setItem;}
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
