import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import React,{act} from 'react';import {installOverlayGlobals} from './dom-overlays.mjs';import {empty,withNodes} from './.build/data.mjs';import {bullet} from '../src/domain.mjs';
const dom=new JSDOM('<div class="app"><div id="root"></div></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Node','DOMParser','MutationObserver','localStorage'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});
installOverlayGlobals(dom);globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
const {createRoot}=await import('react-dom/client');const {Pinboard}=await import('./.build/Pinboard.mjs');
const click=async b=>act(async()=>{assert(b);b.click();});const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);
const input=async(label,value)=>act(async()=>{const el=document.querySelector(`[aria-label="${label}"]`);assert(el);Object.getOwnPropertyDescriptor(el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new window.Event('input',{bubbles:true}));});
const props=doc=>({doc,assets:new Map(),disabled:false,onChange:()=>{},onOpen:()=>{},onEditEnd:()=>{},renderEditor:()=>null,onToggle:()=>{}});
test('failed insertion retains the local draft, duplicate clicks wait for acknowledgement, success clears it',async()=>{
 localStorage.clear();const root=createRoot(document.querySelector('#root'));let calls=0,resolve,fail=true;const pending=new Promise(r=>resolve=r);
 try{await act(async()=>root.render(React.createElement(Pinboard,{...props(empty()),onCreate:async()=>{calls++;if(fail)throw Error('Storage full. Draft retained.');await pending;return 'saved';}})));
 await click(button('Take a note…'));await input('Note title','Recoverable draft');await input('Note text','Keep every word');await click(button('Add note'));assert.match(document.querySelector('dialog [role="alert"]').textContent,/Draft retained/);assert.equal(document.querySelector('[aria-label="Note text"]').value,'Keep every word');assert([...Array(localStorage.length)].some((_,i)=>localStorage.getItem(localStorage.key(i)).includes('Keep every word')));
 fail=false;await act(async()=>{button('Add note').click();button('Add note').click();});assert.equal(calls,2);await act(async()=>resolve());assert.equal(document.querySelector('[aria-label="Note text"]'),null);assert(![...Array(localStorage.length)].some((_,i)=>localStorage.getItem(localStorage.key(i)).includes('Keep every word')));
 }finally{await act(()=>root.unmount());}
});
test('deleting an open source preserves its last copyable branch and removes the editor',async()=>{
 const root=createRoot(document.querySelector('#root'));let d=withNodes(empty(),[bullet('a',{text:'Keep this #pin'}),bullet('b',{parentId:'a',text:'Keep its child'})]);const render=()=>act(async()=>root.render(React.createElement(Pinboard,{...props(d),renderEditor:()=>React.createElement('div',{'data-test-editor':true},'Original editor'),onCreate:async()=>''})));
 try{await render();await click(document.querySelector('[aria-label="Edit Keep this"]'));assert(document.querySelector('[data-test-editor]'));d=withNodes(d,[]);await render();assert.equal(document.querySelector('[data-test-editor]'),null);assert.equal(document.querySelector('[aria-label="Recovered note text"]').value,'Keep this #pin\nKeep its child');assert.equal(document.querySelector('[aria-label="Recovered note text"]').readOnly,true);
 }finally{await act(()=>root.unmount());}
});
