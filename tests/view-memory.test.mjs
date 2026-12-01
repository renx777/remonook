import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import React,{act} from 'react';import {createRoot} from 'react-dom/client';
import {bullet} from '../src/domain.mjs';
const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','Node','DOMParser','MutationObserver'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.getComputedStyle=window.getComputedStyle.bind(window);globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
const {ensureCalendarHierarchy,repairCalendarHierarchy}=await import('./.build/CalendarView.mjs');
const {createViewMemory,ViewMemoryContext,useViewMemoryStore,useRememberedState}=await import('./.build/ViewMemory.mjs');
const legacy=nodes=>{let next=nodes;for(const n of nodes.filter(n=>/^journal-\d{4}-\d{2}-\d{2}$/.test(n.id)))next=ensureCalendarHierarchy(next,n.id.slice(8)).nodes;return next;};
test('calendar repair matches the existing migration, including aliases and competing canonical branches',()=>{
 const day=(date,parentId=null)=>bullet('journal-'+date,{parentId,text:'My custom date heading'});
 for(const initial of [
  [day('2025-01-01'),day('2026-03-04')],
  [bullet('mine',{text:'📅 Calendar'}),bullet('year',{parentId:'mine',text:'2025'}),bullet('month',{parentId:'year',text:'January'}),day('2025-01-02','month')],
  [bullet('mine',{text:'Calendar'}),bullet('cal-root',{text:'Calendar 2'}),bullet('alias',{parentId:'mine',text:'2025'}),bullet('cal-year-2025',{parentId:'cal-root',text:'2025'}),day('2025-01-02')],
 ]){
  const before=structuredClone(initial),expected=legacy(initial),actual=repairCalendarHierarchy(initial);
  assert.deepEqual(actual,expected);assert.deepEqual(initial,before);
  assert.equal(repairCalendarHierarchy(actual),actual,'An already attached notebook needs no migration copy');
 }
});
test('remembered collection input survives remounts and keys, but never crosses an account boundary',async()=>{
 let setValue;function Field(){const [value,set]=useRememberedState('search','');setValue=set;return React.createElement('span',null,value);}
 function Workspace({owner,show=true}){const memory=useViewMemoryStore(owner);return React.createElement(ViewMemoryContext.Provider,{value:memory},show&&React.createElement(Field));}
 const root=createRoot(document.getElementById('root'));const render=(owner,show)=>root.render(React.createElement(Workspace,{owner,show}));
 try{
  await act(()=>render('account-a',true));await act(()=>setValue('Movie shelf draft'));
  await act(()=>render('account-a',false));await act(()=>render('account-a',true));assert.equal(document.querySelector('span').textContent,'Movie shelf draft');
  await act(()=>render('account-b',true));assert.equal(document.querySelector('span').textContent,'');
  const cache=createViewMemory();for(let i=0;i<40;i++)cache.set('view-'+i,i);assert.equal(cache.get('view-0'),undefined);assert.equal(cache.get('view-39'),39);
 }finally{await act(()=>root.unmount());}
});
test('dashboard waits for its real content width and responds to resizing without remounting content',async()=>{
 const {useDashboardWidth}=await import('./.build/useDashboardWidth.mjs');
 let deliver,disconnected=false,mounts=0;
 globalThis.ResizeObserver=class {constructor(callback){deliver=callback;}observe(){}disconnect(){disconnected=true;}};
 const widths=[];
 function Widget(){React.useEffect(()=>{mounts++;},[]);return React.createElement('textarea',{defaultValue:'Draft stays here'});}
 function Board(){const {containerRef,width}=useDashboardWidth();widths.push(width);return React.createElement('div',{ref:containerRef},width>0&&React.createElement(Widget));}
 const root=createRoot(document.getElementById('root'));
 try{
  await act(()=>root.render(React.createElement(Board)));assert.deepEqual(widths,[0]);assert.equal(document.querySelector('textarea'),null);
  await act(()=>deliver([{contentRect:{width:1040}}]));assert.equal(widths.at(-1),1040);const input=document.querySelector('textarea');input.value='Unsaved capture';
  await act(()=>deliver([{contentRect:{width:880.4}}]));assert.equal(widths.at(-1),880);assert.equal(document.querySelector('textarea'),input);assert.equal(input.value,'Unsaved capture');assert.equal(mounts,1);
  await act(()=>deliver([{contentRect:{width:0}}]));assert.equal(document.querySelector('textarea'),null);
 }finally{await act(()=>root.unmount());delete globalThis.ResizeObserver;}
 assert.equal(disconnected,true);
});
test.after(()=>dom.window.close());
