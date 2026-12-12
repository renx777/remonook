import {addTimelineItem,timelineItems} from '../src/calendar-timeline.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';import React,{act} from 'react';import {createRoot} from 'react-dom/client';
const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'});for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','localStorage'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {CalendarTasks}=await import('./.build/CalendarTasks.mjs'),{empty,withNodes}=await import('./.build/data.mjs'),{bullet}=await import('../src/domain.mjs');
test('timeline keyboard, precise form, deleted target and local view selection preserve one-step mutations',async()=>{
 let doc=withNodes(empty(),[bullet('t',{text:'Read chapters',taskState:'TODO',scheduledDate:'2026-11-27',taskStartTime:'09:00',taskBlockMinutes:30})]),changes=0;const root=createRoot(document.getElementById('root'));const render=()=>root.render(React.createElement(CalendarTasks,{doc,date:'2026-11-27',disabled:false,onOpen(){},onChange(fn){doc=fn(doc);changes++;render();}}));
 try{await act(render);await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Timeline').click());assert.ok(document.querySelector('.timeline-scroll'));assert.equal(document.querySelector('.timeline-scroll').scrollTop,480,'Initial view starts near the first item, not midnight');let move=document.querySelector('[aria-label="Move Read chapters"]');await act(async()=>move.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true})));assert.equal(changes,1);assert.equal(doc.tables.bullets[0].taskStartTime,'09:05');
 await act(async()=>document.querySelector('[aria-label="Resize Read chapters"]').dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true})));assert.equal(changes,2);assert.equal(doc.tables.bullets[0].taskBlockMinutes,45);
 await act(async()=>document.querySelector('[aria-label="Edit time for Read chapters"]').click());doc=withNodes(doc,[]);await act(render);await act(async()=>document.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));assert.match(document.querySelector('[role=alert]').textContent,/no longer|removed|exists/);assert.ok(document.querySelector('form'));assert.equal(doc.tables.bullets.length,0);assert.equal(changes,2);

 const slot=document.querySelector('[aria-label="Schedule at 10:00"]');
 await act(async()=>slot.dispatchEvent(new window.MouseEvent('click',{bubbles:true,detail:1,clientY:34})));
 assert.equal(document.querySelector('[aria-label="Schedule on timeline"] input[type="time"]').value,'10:30');
 assert.equal(document.querySelector('[aria-label="Edit timeline item"]'),null);
 await act(async()=>slot.click());
 assert.equal(document.querySelector('[aria-label="Schedule on timeline"] input[type="time"]').value,'10:00');
 }finally{await act(async()=>root.unmount());dom.window.close();}
});

test('a timeline slot creates ordinary tasks and calendar events at the selected time',()=>{
 const date='2026-11-27', otherDate='2026-11-28', base=empty();
 const withTask=addTimelineItem(base,{type:'task',title:'Read at 3pm',date,time:'10:30',minutes:45});
 const doc=addTimelineItem(withTask,{type:'event',title:'Call Alex',date,time:'11:15',minutes:0});
 assert.deepEqual(timelineItems(doc,date).map(item=>[item.type,item.title,item.time,item.minutes]),[
  ['task','Read at 3pm','10:30',45],
  ['event','Call Alex','11:15',0],
 ]);
 assert.deepEqual(timelineItems(doc,otherDate),[]);
 assert.throws(()=>addTimelineItem(doc,{type:'event',title:'Too late',date,time:'24:00',minutes:0}),/valid date and start time/);
});
