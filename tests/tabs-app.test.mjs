import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';
import { act } from 'react';
import { empty, withNodes, save, load, getAssets } from './.build/data.mjs';
import { bullet } from '../src/domain.mjs';

const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'Node', 'DOMParser', 'MutationObserver', 'getComputedStyle']) Object.defineProperty(globalThis, key, { value: key === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key], configurable: true });
globalThis.localStorage=window.localStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
window.ResizeObserver = globalThis.ResizeObserver;
dom.window.Element.prototype.scrollIntoView = function () {};
globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;}observe(target){this.callback([{isIntersecting:true,target}]);}disconnect(){}};
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window); globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
HTMLElement.prototype.scrollTo = function ({ top = 0 }) { this.scrollTop = top; };
dom.window.Range.prototype.getClientRects = () => [];
dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
const wait = async check => { for (let i = 0; i < 150; i++) { if (check()) return; await act(async () => new Promise(resolve => setTimeout(resolve, 20))); } throw Error('Timed out waiting for inline emoji UI'); };
const key = async value => act(async () => document.querySelector('.tiptap').dispatchEvent(new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })));




test('tabs keep separate places, switch with keys, close with Undo, pin, persist and jump to open notes',async()=>{
 const doc=withNodes(empty(),[bullet('alpha',{text:'Alpha'}),bullet('a1',{parentId:'alpha',text:'Alpha child'}),bullet('beta',{position:1,text:'Beta'}),bullet('b1',{parentId:'beta',text:'Beta child'}),bullet('gamma',{position:2,text:'Gamma'})]);
 doc.web={...doc.web,starredNodes:['alpha','beta','gamma']};
 await save(null,doc);let app;
 const click=async selector=>act(async()=>{const el=typeof selector==='string'?document.querySelector(selector):selector;assert.ok(el,String(selector));el.click();});
 const keydown=async init=>act(async()=>window.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,...init})));
 const tabs=()=>[...document.querySelectorAll('.workspace-tab')];
 const titles=()=>tabs().map(t=>t.querySelector('[role="tab"]').getAttribute('aria-label').split(',')[0]);
 const activeTitle=()=>document.querySelector('.workspace-tab.is-active [role="tab"]').getAttribute('aria-label').split(',')[0];
 const starred=text=>[...document.querySelectorAll('.sidebar button')].find(b=>b.textContent.trim()===text);
 const saved=()=>JSON.parse(localStorage.getItem('remo-tabs-v1'));
 try{
 await act(async()=>{app=await import('./.build/app.mjs');});await wait(()=>document.querySelector('[data-node-id="alpha"]'));
 assert.deepEqual(titles(),['Notes'],'an upgrade starts with one Notes tab');
 await click('[data-node-id="alpha"] .bullet-dot-btn');assert.deepEqual(titles(),['Alpha']);
 await keydown({key:'t',code:'KeyT',altKey:true});
 assert.deepEqual(titles(),['Alpha','Notes']);assert.equal(activeTitle(),'Notes');
 assert.ok(document.querySelector('[data-command-palette]'),'a new tab opens Jump to');
 await keydown({key:'Escape',code:'Escape'});await act(async()=>document.querySelector('[data-command-palette] input')?.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
 await click(starred('Beta'));assert.deepEqual(titles(),['Alpha','Beta']);assert.ok(document.querySelector('[data-node-id="b1"]'));
 await click(tabs()[0].querySelector('[role="tab"]'));await wait(()=>document.querySelector('[data-node-id="a1"]'));assert.equal(activeTitle(),'Alpha');assert.equal(document.querySelector('[data-node-id="b1"]'),null,'only the tab in front is mounted');
 await keydown({key:']',code:'BracketRight',altKey:true});await wait(()=>activeTitle()==='Beta');
 await keydown({key:'1',code:'Digit1',altKey:true});await wait(()=>activeTitle()==='Alpha');
 await click(starred('Beta'));await wait(()=>activeTitle()==='Beta');assert.equal(tabs().length,2,'a note that is already open jumps to its tab');
 await act(async()=>starred('Gamma').dispatchEvent(new window.MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true})));
 assert.deepEqual(titles(),['Alpha','Beta','Gamma']);assert.equal(activeTitle(),'Beta','Ctrl-click opens in the background');
 assert.match(document.querySelector('.rn-toast').textContent,/Opened “Gamma” in a new tab/);
 assert.equal(saved().tabs.length,3);assert.equal(saved().active,saved().tabs[1].id);
 await click(tabs()[1].querySelector('.workspace-tab-close'));await wait(()=>tabs().length===2);
 assert.deepEqual(titles(),['Alpha','Gamma']);assert.equal(activeTitle(),'Gamma');assert.match(document.querySelector('.rn-toast').textContent,/Closed “Beta”/);
 await click([...document.querySelectorAll('.rn-toast button')].find(b=>b.textContent.startsWith('Undo')));await wait(()=>tabs().length===3);
 assert.equal(activeTitle(),'Beta');assert.ok(document.querySelector('[data-node-id="b1"]'),'reopened with its place');
 await act(async()=>tabs()[2].querySelector('[role="tab"]').dispatchEvent(new window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:10,clientY:10})));
 await click([...document.querySelectorAll('.tabs-menu button')].find(b=>b.textContent==='Pin tab'));
 assert.ok(tabs()[0].classList.contains('is-pinned'));assert.equal(tabs()[0].querySelector('.workspace-tab-close'),null);
 await click(tabs()[0].querySelector('[role="tab"]'));await wait(()=>document.querySelector('.workspace-tab.is-pinned.is-active'));
 await keydown({key:'W',code:'KeyW',altKey:true,shiftKey:true});assert.equal(tabs().length,3,'pinned tabs do not close');
 await click(starred('Alpha'));await wait(()=>activeTitle()==='Alpha');
 await click(starred('Gamma'));await wait(()=>activeTitle()==='Gamma');assert.equal(tabs().length,3);
 await keydown({key:'A',code:'KeyA',altKey:true,shiftKey:true});assert.ok(document.querySelector('.tabs-finder'));
 const find=document.querySelector('.tabs-finder input');await act(async()=>{Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(find,'alp');find.dispatchEvent(new window.Event('input',{bubbles:true}));});
 assert.equal(document.querySelectorAll('.tabs-finder-list button').length,1);
 await act(async()=>find.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true})));await wait(()=>activeTitle()==='Alpha');assert.equal(document.querySelector('.tabs-finder'),null);
 const stored=saved();assert.equal(stored.tabs.length,3);assert.equal(stored.tabs[0].pinned,true);
 }finally{if(app)await act(async()=>app.appRoot.unmount());dom.window.close();}
});
