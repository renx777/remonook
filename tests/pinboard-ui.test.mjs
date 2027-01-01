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
 await click(button('Take a note…'));await input('Note title','Recoverable draft');await input('Note text','Keep every word');await click(button('Close'));assert.match(document.querySelector('.pin-new-form [role="alert"]').textContent,/Draft retained/);assert.equal(document.querySelector('[aria-label="Note text"]').value,'Keep every word');assert([...Array(localStorage.length)].some((_,i)=>localStorage.getItem(localStorage.key(i)).includes('Keep every word')));
 fail=false;await act(async()=>{button('Close').click();button('Close').click();});assert.equal(calls,2);await act(async()=>resolve());assert.equal(document.querySelector('[aria-label="Note text"]'),null);assert(![...Array(localStorage.length)].some((_,i)=>localStorage.getItem(localStorage.key(i)).includes('Keep every word')));
 }finally{await act(()=>root.unmount());}
});
test('deleting an open source preserves its last copyable branch and removes the editor',async()=>{
 const root=createRoot(document.querySelector('#root'));let d=withNodes(empty(),[bullet('a',{text:'Keep this #pin'}),bullet('b',{parentId:'a',text:'Keep its child'})]);const render=()=>act(async()=>root.render(React.createElement(Pinboard,{...props(d),renderEditor:()=>React.createElement('div',{'data-test-editor':true},'Original editor'),onCreate:async()=>''})));
 try{await render();await click(document.querySelector('[aria-label="Edit Keep this"]'));assert(document.querySelector('[data-test-editor]'));d=withNodes(d,[]);await render();assert.equal(document.querySelector('[data-test-editor]'),null);assert.equal(document.querySelector('[aria-label="Recovered note text"]').value,'Keep this #pin\nKeep its child');assert.equal(document.querySelector('[aria-label="Recovered note text"]').readOnly,true);
 }finally{await act(()=>root.unmount());}
});
test('inline capture preserves pin, colour, checklist and formatting choices with draft undo/redo',async()=>{
 localStorage.clear();const root=createRoot(document.querySelector('#root'));let received=null;
 try{await act(async()=>root.render(React.createElement(Pinboard,{...props(empty()),onCreate:async draft=>{received=draft;return 'new-note';}})));
 await click(document.querySelector('[aria-label="New checklist"]'));assert.equal(document.querySelector('[aria-label="Checklist"]').getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('dialog'),null,'capture expands inline');
 await input('Note title','A useful list #pin');await click(document.querySelector('.pin-new-form [aria-label="More note options"]'));await click(button('Edit checklist as text'));await input('Note text','Tea\nBread');await click(document.querySelector('[aria-label="Unpin new note"]'));
 await click(document.querySelector('.pin-new-form [aria-label="Card colour"]'));await click(document.querySelector('[aria-label="Blue card"]'));
 await click(document.querySelector('[aria-label="Format note text"]'));await click(document.querySelector('[aria-label="Bold"]'));assert.match(document.querySelector('[aria-label="Formatted text preview"]').innerHTML,/font-weight/);
 await click(document.querySelector('[aria-label="Undo draft"]'));assert.equal(document.querySelector('[aria-label="Formatted text preview"]'),null);await click(document.querySelector('[aria-label="Redo draft"]'));assert(document.querySelector('[aria-label="Formatted text preview"]'));
 await click(button('Close'));assert.equal(received.pinned,false);assert(!received.title.includes('#pin'));assert.equal(received.color,'blue');assert.equal(received.checklist,true);assert.match(received.bodyFormatting,/BOLD/);
 }finally{await act(()=>root.unmount());}
});
test('checklist capture splits at the caret, pastes multiple items, and removes an empty item with Backspace',async()=>{
 localStorage.clear();const root=createRoot(document.querySelector('#root'));let received;
 try{await act(async()=>root.render(React.createElement(Pinboard,{...props(empty()),onCreate:async draft=>{received=draft;return 'list';}})));
 await click(document.querySelector('[aria-label="New checklist"]'));await input('Checklist item 1','TeaBread');
 await act(async()=>{const el=document.querySelector('[aria-label="Checklist item 1"]');el.setSelectionRange(3,3);el.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));});
 assert.equal(document.querySelector('[aria-label="Checklist item 1"]').value,'Tea');assert.equal(document.querySelector('[aria-label="Checklist item 2"]').value,'Bread');
 await act(async()=>{const el=document.querySelector('[aria-label="Checklist item 2"]');el.setSelectionRange(0,5);const event=new window.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(event,'clipboardData',{value:{getData:()=> 'Milk\n[x] Fruit'}});el.dispatchEvent(event);});
 assert.equal(document.querySelector('[aria-label="Checklist item 2"]').value,'Milk');assert.equal(document.querySelector('[aria-label="Complete draft item 3"]').checked,true);
 await click(button('List item'));await act(async()=>document.querySelector('[aria-label="Checklist item 4"]').dispatchEvent(new window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true})));assert.equal(document.querySelector('[aria-label="Checklist item 4"]'),null);
 await click(button('Close'));assert.equal(received.body,'Tea\nMilk\n[x] Fruit');
 }finally{await act(()=>root.unmount());}
});
test('a masked card hides its text until the Pinboard password is entered',async()=>{
 const {createPinLock,setPinLock,isMaskedPin}=await import('../src/pin-mask.mjs');const {setPinned,patchPin}=await import('../src/pinboard.mjs');
 const root=createRoot(document.querySelector('#root'));let d=setPinned(withNodes(empty(),[bullet('a',{text:'Locker code'}),bullet('b',{parentId:'a',text:'Secret 4821'})]),'a',true),opened=null;
 const render=()=>act(async()=>root.render(React.createElement(Pinboard,{...props(d),onChange:u=>{d=u(d);},renderEditor:id=>{opened=id;return React.createElement('div',{'data-test-editor':id});}})));
 const waitFor=async check=>{for(let i=0;i<200&&!check();i++)await act(async()=>new Promise(r=>setTimeout(r,20)));assert(check());};
 try{await render();
  await click(button('Mask with password'));await waitFor(()=>document.querySelector('.pin-lock-dialog'));
  await input('New Pinboard password','abcd');await input('Confirm Pinboard password','abce');await click(button('Save password'));await waitFor(()=>/do not match/.test(document.querySelector('.pin-lock-dialog').textContent));
  await input('Confirm Pinboard password','abcd');await click(button('Save password'));await waitFor(()=>!document.querySelector('.pin-lock-dialog'));await render();
  assert.equal(isMaskedPin(d,'a'),true);assert.doesNotMatch(document.querySelector('.pinboard').textContent,/Locker code|Secret 4821/);assert(button('Unlock masked note')||document.querySelector('[aria-label="Unlock masked note"]'));
  await input('Search pinned notes','Secret');assert.equal(document.querySelector('[aria-label="Unlock masked note"]'),null,'search never matches a hidden note');await input('Search pinned notes','');
  await click(document.querySelector('[aria-label="Unlock masked note"]'));await waitFor(()=>document.querySelector('.pin-lock-dialog'));
  await input('Pinboard password','wrong');await click(button('Unlock'));await waitFor(()=>/not right/.test(document.querySelector('.pin-lock-dialog').textContent));assert.equal(opened,null);
  await input('Pinboard password','abcd');await click(button('Unlock'));await waitFor(()=>opened==='a');assert.match(document.querySelector('.pinboard').textContent,/Secret 4821/);
  await click(document.querySelector('[aria-label="Back to Pinboard"]'));await click(document.querySelector('[aria-label="Lock note again"]'));assert.doesNotMatch(document.querySelector('.pinboard').textContent,/Secret 4821/);
 }finally{await act(()=>root.unmount());}
});
test('forgetting the mask password needs the account owner to sign in again',async()=>{
 const {createPinLock,setPinLock,isMaskedPin,pinLock}=await import('../src/pin-mask.mjs');const {setPinned,patchPin}=await import('../src/pinboard.mjs');
 let d=setPinLock(patchPin(setPinned(withNodes(empty(),[bullet('a',{text:'Locker code'})]),'a',true),'a',{masked:true}),await createPinLock('abcd',100000));
 const root=createRoot(document.querySelector('#root')),calls=[];let owner;
 const render=()=>act(async()=>root.render(React.createElement(Pinboard,{...props(d),owner,onChange:u=>{d=u(d);}})));
 const waitFor=async check=>{for(let i=0;i<200&&!check();i++)await act(async()=>new Promise(r=>setTimeout(r,20)));assert(check());};
 try{await render();await click(document.querySelector('[aria-label="Unlock masked note"]'));await waitFor(()=>document.querySelector('.pin-lock-dialog'));await click(button('Forgot password?'));
  assert.match(document.querySelector('.pin-lock-dialog').textContent,/not signed in/);assert.equal([...document.querySelectorAll('.pin-lock-dialog button')].some(b=>/remove/i.test(b.textContent)),false,'no reset without an account');
  await click(button('Cancel')||button('Back'));await act(async()=>root.unmount());
  owner={methods:['password'],email:'owner@example.com',confirm:async(method,password)=>{calls.push([method,password]);if(password!=='account-pass')throw Error('That account password is not right.');}};
  const again=createRoot(document.querySelector('#root'));await act(async()=>again.render(React.createElement(Pinboard,{...props(d),owner,onChange:u=>{d=u(d);}})));
  await click(document.querySelector('[aria-label="Unlock masked note"]'));await waitFor(()=>document.querySelector('.pin-lock-dialog'));await click(button('Forgot password?'));
  await input('RemoNook account password','guess');await click(button('Confirm and remove password'));await waitFor(()=>/not right/.test(document.querySelector('.pin-lock-dialog').textContent));assert(pinLock(d),'a failed sign-in keeps the password');
  await input('RemoNook account password','account-pass');await click(button('Confirm and remove password'));await waitFor(()=>!pinLock(d));
  assert.deepEqual(calls,[['password','guess'],['password','account-pass']]);assert.equal(isMaskedPin(d,'a'),false);assert.equal(d.tables.bullets[0].text.includes('Locker code'),true);
  await act(async()=>again.unmount());
 }catch(e){try{await act(()=>root.unmount());}catch{}throw e;}
});
