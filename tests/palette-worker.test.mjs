import test from'node:test';import assert from'node:assert/strict';import{JSDOM}from'jsdom';
const dom=new JSDOM('<div class="app"><button id="origin">Commands</button><div id="root"></div></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const k of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLButtonElement','Node','NodeFilter','Element','MutationObserver','Event','CustomEvent'])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};HTMLElement.prototype.scrollIntoView=function(){};

import {preparePaletteNotes,searchPaletteNotes} from '../src/palette-search.mjs';
const workers=[];
globalThis.Worker=class {
  requests=[]; terminated=false; rows=[];
  constructor(){workers.push(this);}
  postMessage(message){this.requests.push(message);if(message.notes)this.rows=preparePaletteNotes(message.notes);}
  terminate(){this.terminated=true;}
  reply(index){const request=this.requests[index];this.onmessage?.({data:{id:request.id,...searchPaletteNotes(this.rows,request.query)}});}
};
const React=await import('react'),{act}=React,{createRoot}=await import('react-dom/client'),{CommandPalette}=await import('./.build/CommandPalette.mjs');
const settle=()=>act(async()=>new Promise(resolve=>setTimeout(resolve,30)));
const query=async text=>{const input=document.querySelector('[cmdk-input]');await act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,text);input.dispatchEvent(new window.Event('input',{bubbles:true}));});await settle();};

test('blank opening needs no worker and stale worker replies cannot cross queries or note snapshots',async()=>{
  const root=createRoot(document.getElementById('root'));
  const oldNotes=[...Array.from({length:1000},(_,i)=>({id:'old-'+i,text:'First note '+i,parentId:null})),{id:'target',text:'Second target',parentId:null}];
  const render=nodes=>root.render(React.createElement(CommandPalette,{nodes,actions:[],onChoose:()=>{},onClose:()=>{}}));
  try {
    await act(()=>render(oldNotes));await settle();
    assert.equal(workers.length,0);
    assert.equal(document.querySelectorAll('[cmdk-item]').length,40);
    await query('first');assert.equal(workers.length,1);
    await query('second');assert.equal(workers[0].requests.length,2);
    await act(()=>workers[0].reply(0));
    assert.equal(document.querySelectorAll('[cmdk-item]').length,0);
    await act(()=>workers[0].reply(1));await settle();
    assert.equal(document.querySelectorAll('[cmdk-item]').length,1);
    assert.match(document.querySelector('[cmdk-item]').textContent,/Second target/);
    await query(' ');
    assert.equal(workers[0].requests.length,2);
    await act(()=>workers[0].reply(1));
    assert.equal(document.querySelectorAll('[cmdk-item]').length,40);
    await act(()=>workers[0].onerror({preventDefault(){}}));
    assert.equal(workers[0].terminated,true,'A worker that fails after clearing the query is retired');
    await query('first');assert.equal(workers.length,2);
    const recovered=workers.at(-1);
    await act(()=>recovered.reply(0));await settle();
    assert.equal(document.querySelectorAll('[cmdk-item]').length,40);
    await query(' ');
    const newNotes=Array.from({length:1000},(_,i)=>({id:'owner-'+i,text:'New owner '+i,parentId:null}));
    await act(()=>render(newNotes));await settle();
    assert.equal(recovered.terminated,true);
    await query('new');assert.equal(workers.length,3);
    const ownerWorker=workers.at(-1);
    await act(()=>workers[0].onerror({preventDefault(){}}));
    assert.equal(ownerWorker.terminated,false,'An old worker error cannot retire the current worker');
    await act(()=>workers[0].reply(1));
    assert.equal(document.querySelectorAll('[cmdk-item]').length,0);
    await act(()=>ownerWorker.reply(0));await settle();
    assert.equal(document.querySelectorAll('[cmdk-item]').length,40);
    assert([...document.querySelectorAll('[cmdk-item]')].every(item=>item.dataset.value.startsWith('note:owner-')));
    await act(()=>ownerWorker.onerror({preventDefault(){}}));
    await query('no match anywhere');
    await act(()=>workers.at(-1).reply(0));await settle();
    assert.match(document.querySelector('.command-empty').textContent,/No matches/);
  } finally {await act(()=>root.unmount());await settle();}
  assert.equal(workers.at(-1).terminated,true);
  dom.window.close();
});
