import { test } from 'node:test';
import assert from 'node:assert/strict';
import React, { act, useState } from 'react';
import { JSDOM } from 'jsdom';
import { bullet } from '../src/domain.mjs';

const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost', pretendToBeVisual: true });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'DOMParser', 'MutationObserver']) Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true });
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
HTMLElement.prototype.scrollTo = function ({ top = 0 }) { this.scrollTop = top; };
HTMLElement.prototype.getBoundingClientRect = function () {
  const top = parseFloat(this.style.top) || 0, height = this.classList.contains('outline-row') ? 28 : 600;
  return { x: 0, y: top, top, left: 0, right: 800, bottom: top + height, width: 800, height, toJSON() {} };
};
window.Range.prototype.getClientRects = () => [];
window.Range.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
const { createRoot } = await import('react-dom/client');
const { OutlineView } = await import('./.build/OutlineView.mjs');

const observers = [];
globalThis.ResizeObserver = class {
  targets = new Set(); disconnected = false;
  constructor(callback) { this.callback = callback; observers.push(this); }
  observe(element) { this.targets.add(element); }
  unobserve(element) { this.targets.delete(element); }
  disconnect() { this.disconnected = true; this.targets.clear(); }
};
const noop = () => {};
const nodes = Array.from({length: 300}, (_, i) => bullet('row-' + i, {text:'Note ' + i,position:i}));
const assets = new Map(), media = [];
test('scrolling keeps the row observer and only observes mounted rows, including later size changes', async () => {
  const root = createRoot(document.getElementById('root'));
  let commits = 0;
  try {
    await act(async () => {
      const outline = React.createElement(OutlineView, {nodes, scope:null, search:'', showCompleted:true, editing:null, caret:null, disabled:false,assets,media,onEdit:noop,onZoom:noop,onToggle:noop,onChange:noop,onCommand:noop,onOutlinePaste:noop,onReady:noop,onMove:noop,onTask:noop,onMenu:noop});
      root.render(React.createElement(React.Profiler, {id:'outline',onRender:()=>{commits++;}}, outline));
      await new Promise(resolve=>setTimeout(resolve,30));
    });
    const rows = observers.find(observer=>[...observer.targets].some(el=>el.dataset.nodeId));
    assert(rows);
    const count = observers.length;
    const initialRows = new Set(rows.targets);
    const scroller = document.querySelector('.outline-scroll');
    await act(()=>{scroller.scrollTop=4500;scroller.dispatchEvent(new window.Event('scroll',{bubbles:true}));});
    assert.equal(observers.length,count);
    assert.equal(rows.disconnected,false);
    const mounted=[...document.querySelectorAll('.outline-row')];
    assert(commits > 0 && mounted.some(el=>!initialRows.has(el)));
    assert(mounted.every(el=>rows.targets.has(el)));
    assert([...rows.targets].every(el=>el.isConnected));
    const item=mounted[0],next=mounted[1],before=parseFloat(next.style.top);
    const beforeMeasure = commits;
    await act(()=>rows.callback(mounted.map(target=>({target}))));
    assert.equal(commits,beforeMeasure,'measuring newly mounted rows at their estimated height must not commit another render');
    item.getBoundingClientRect=()=>({height:100});
    await act(()=>rows.callback([{target:item}]));
    assert(parseFloat(next.style.top)>before);
    assert.equal(observers.length,count);
  } finally {await act(()=>root.unmount());}
  assert(observers.every(observer=>observer.disconnected));
});
