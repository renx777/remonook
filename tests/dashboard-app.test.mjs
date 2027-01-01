import {installOverlayGlobals} from './dom-overlays.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import 'fake-indexeddb/auto';
import {act} from 'react';
import {empty,withNodes,save,load} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {localDate,saveCalendarEvent} from '../src/calendar-events.mjs';

const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/#app',pretendToBeVisual:true});
for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLTextAreaElement','HTMLSelectElement','Node','Element','DOMParser','MutationObserver','getComputedStyle'])Object.defineProperty(globalThis,key,{value:key==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[key],configurable:true});
installOverlayGlobals(dom);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.ResizeObserver=undefined;
const realInterval=globalThis.setInterval;globalThis.setInterval=(fn,delay,...args)=>realInterval(fn,delay===1000?3600000:delay,...args);
globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
HTMLElement.prototype.scrollTo=function({top=0}){this.scrollTop=top;};
let containerWidth=1040;
Object.defineProperty(HTMLElement.prototype,'offsetWidth',{get(){return containerWidth;}});
Object.defineProperty(HTMLElement.prototype,'clientWidth',{get(){return containerWidth;}});
HTMLElement.prototype.getBoundingClientRect=function(){return {x:0,y:0,top:0,left:0,right:containerWidth,bottom:800,width:containerWidth,height:800,toJSON(){}};};
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
const wait=async check=>{for(let i=0;i<150;i++){if(check())return;await act(async()=>new Promise(resolve=>setTimeout(resolve,20)));}throw Error('Timed out waiting for dashboard');};
const click=async selector=>act(async()=>{const target=typeof selector==='string'?document.querySelector(selector):selector;assert.ok(target,selector);if(target.matches('.dash-widget-more, .study-card-more')) target.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})); else target.click();});
const textButton=(selector,text)=>[...document.querySelectorAll(selector)].find(button=>button.textContent.trim()===text);
const input=async(selector,value)=>act(async()=>{const el=document.querySelector(selector);assert.ok(el,selector);Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new window.Event('input',{bubbles:true}));});
const choose=async(selector,value)=>act(async()=>{const el=document.querySelector(selector);assert.ok(el,selector);el.value=value;el.dispatchEvent(new window.Event('change',{bubbles:true}));});
const stored=async()=>{await act(async()=>new Promise(resolve=>setTimeout(resolve,250)));return load();};
const openDashboard=async()=>{await click(textButton('.sidebar nav button','Dashboard'));await wait(()=>document.querySelector('.dash-widget'));};

test('dashboard widgets customize, save habits, survive timer suspension, capture notes and reorganize without changing source notes',async()=>{
 // Run on a clock that starts at 10:00 today and moves in real time, so the 25-minute focus session and
 // its break never cross midnight; new Date() follows Date.now so both agree on the day.
 const RealDate=globalThis.Date,started=RealDate.now(),base=new RealDate();base.setHours(10,0,0,0);
 globalThis.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[globalThis.Date.now()]));}};
 globalThis.Date.now=()=>base.getTime()+(RealDate.now()-started);
 let doc=withNodes(empty(),[bullet('task',{text:'Prepare for the workshop',taskState:'TODO'}),bullet('question',{text:'A question',kind:'QUESTION',position:1}),bullet('answer',{text:'An answer',parentId:'question'}),
  bullet('packing',{text:'Packing #pin',position:2}),bullet('passport',{text:'Passport #todo',parentId:'packing'})]);
 doc.web.starredNodes=['packing','missing'];
 doc.web.starredSearches=['#project'];
 for(let i=0;i<5;i++)doc=saveCalendarEvent(doc,{title:'Additional reminder '+i,kind:'target',date:localDate(),repeat:'none',leadDays:7,time:'',notes:''});
 doc=saveCalendarEvent(doc,{title:'Workshop',kind:'appointment',date:localDate(),repeat:'none',leadDays:7,time:'',notes:''});
 await save(null,doc,'dashboard fixture');let app;const realNow=Date.now;
 try{
  await act(async()=>{app=await import('./.build/app.mjs');});await wait(()=>document.querySelector('.outline-scroll'));await openDashboard();
  assert.equal(document.querySelectorAll('.dash-widget').length,5);
  assert.equal(document.querySelector('[role="tab"][aria-selected="true"]').textContent,'Today');
  assert.ok(document.querySelector('[aria-label="Add dashboard tab"]'));
  assert.equal(document.querySelector('.dash-clock-date'),null,'local date is already in the heading');
  await click([...document.querySelectorAll('.dash-agenda-tabs button')].find(b=>b.textContent.startsWith('Reminders')));
  assert.equal(document.querySelectorAll('.dash-reminder-row').length,3);
  assert.match(document.querySelector('.dash-agenda-tabs').textContent,/Reminders6/,'counts include reminders outside the compact preview');
  await click(textButton('.dash-agenda .dash-expand','Show more'));assert.equal(document.querySelectorAll('.dash-reminder-row').length,6);
  await click(textButton('.dash-agenda .dash-expand','Show less'));assert.equal(document.querySelectorAll('.dash-reminder-row').length,3);
  await click([...document.querySelectorAll('.dash-agenda-tabs button')].find(b=>b.textContent.startsWith('Tasks')));
  assert.equal((await load()).web.dashboard,undefined,'Viewing default widgets does not dirty the workspace');
  await click('[aria-label="Options for Clock"]');await click(textButton('.dash-widget-menu button','Customize'));await choose('[aria-label="Clock appearance"]','analog');await act(async()=>document.querySelector('.dash-settings-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
  assert.ok(document.querySelector('.dash-clock-face'));assert.equal((await stored()).web.dashboard.widgets['default-clock'].settings.style,'analog');
  await click('[aria-label="Options for Clock"]');
  await wait(()=>document.activeElement.textContent==='Customize');
  await act(async()=>document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End',bubbles:true})));
  await wait(()=>document.activeElement.textContent==='Remove widget');
  await act(async()=>document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
  await wait(()=>document.activeElement.getAttribute('aria-label')==='Options for Clock');assert.equal(document.querySelector('.dash-widget-menu'),null);
  await click('[aria-label="Options for Clock"]');await click(textButton('.dash-widget-menu button','Customize'));
  await input('[aria-label="Widget name"]','World clock');await choose('[aria-label="Clock appearance"]','split');await choose('[aria-label="Clock time zone"]','UTC');
  await act(async()=>document.querySelector('.dash-settings-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
  assert.ok(document.querySelector('.dash-clock-split'));
  let state=await stored();assert.equal(state.web.dashboard.widgets['default-clock'].title,'World clock');
  await choose('[aria-label="Focus task"]','task');
  await click(textButton('.dash-timer-controls button','Start'));
  state=await stored();const deadline=state.web.dashboard.widgets['default-focus'].timer.endsAt;
  await act(async()=>{Date.now=()=>deadline+1000;window.dispatchEvent(new window.Event('focus'));});
  // The finished session is recorded and the break starts on its own, with the break screen up.
  await wait(()=>document.querySelector('.break-overlay .break-time'));
  state=await stored();assert.equal(Object.keys(state.web.dashboard.focusSessions).length,1);assert.equal(Object.values(state.web.dashboard.focusSessions)[0].taskId,'task');
  assert.equal(state.web.dashboard.widgets['default-focus'].timer.mode,'short');assert.match(document.querySelector('.break-overlay').textContent,/Today so far.*1Focus sessions/);
  // When the break is over the screen goes and the timer is ready for the next session.
  const breakEnds=state.web.dashboard.widgets['default-focus'].timer.endsAt;
  await act(async()=>{Date.now=()=>breakEnds+1000;window.dispatchEvent(new window.Event('focus'));});
  await wait(()=>!document.querySelector('.break-overlay .break-time'));
  Date.now=realNow;await act(async()=>window.dispatchEvent(new window.Event('focus')));
  const today=localDate();await click(`[aria-label="Read for 10 minutes on ${today}"]`);
  assert.equal((await stored()).web.dashboard.checks['habit-read:'+today],true);
  // Adding a habit asks where it goes (Habits setting "Ask me each time"): a simple check here, or a full habit.
  await input('[aria-label="New habit"]','Practice recall');await act(async()=>document.querySelector('.dash-habit-add').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
  await click(textButton('.dash-habit-choice button','A simple check here'));
  assert.ok(Object.values((await stored()).web.dashboard.habits).some(h=>h.title==='Practice recall'));
  await input('[aria-label="New habit"]','Stretch');await act(async()=>document.querySelector('.dash-habit-add').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
  await click(textButton('.dash-habit-choice button','A habit with a grid and notes'));
  assert.ok(Object.values((await stored()).web.trackers.definitions).some(d=>d.label==='Stretch'&&d.type==='yesno'));
  await input('[aria-label="Quick capture note"]','An idea captured from my dashboard');await click('[aria-label="Add capture to notes"]');
  state=await stored();assert.ok(state.tables.bullets.some(n=>n.text==='An idea captured from my dashboard'));
  await input('[aria-label="Quick capture note"]','A draft for later');
  await click([...document.querySelectorAll('.sidebar nav button')].find(button=>button.textContent.trim().startsWith('Notes')));await openDashboard();
  assert.equal(document.querySelector('[aria-label="Quick capture note"]').value,'A draft for later');
  await click(textButton('.dash-page-actions button','Add widget'));
  assert.equal(document.querySelectorAll('.dash-library-card .dash-preview[aria-hidden="true"]').length,20);
  await click('[aria-label="Add Study snapshot widget"]');
  assert.equal(document.querySelectorAll('.dash-widget').length,6);assert.equal(document.querySelector('.dash-study-numbers strong').textContent,'1');
  await click('[aria-label="Options for World clock"]');await click(textButton('.dash-widget-menu button','Move later'));
  state=await stored();assert.equal(state.web.dashboard.widgets['default-clock'].order,1);
  assert.ok(Object.keys(state.web.dashboard.widgets['default-clock'].layouts).length);
  await click('[aria-label="Options for World clock"]');await click(textButton('.dash-size-buttons button','large'));
  state=await stored();assert.ok(Object.values(state.web.dashboard.widgets['default-clock'].layouts).some(l=>l.h===7));
  await click('[aria-label="Options for Quick capture"]');await click(textButton('.dash-widget-menu button','Remove widget'));
  assert.equal(document.querySelectorAll('.dash-widget').length,5);
  await click([...document.querySelectorAll('.dash-agenda-tabs button')].find(b=>b.textContent.startsWith('Reminders')));
  assert.equal(document.querySelectorAll('.dash-reminder-row').length,3);
  assert.match(document.querySelector('.dash-agenda-tabs').textContent,/Reminders6/,'counts include reminders outside the compact preview');
  await click(textButton('.dash-agenda .dash-expand','Show more'));assert.equal(document.querySelectorAll('.dash-reminder-row').length,6);
  await click(textButton('.dash-agenda .dash-expand','Show less'));assert.equal(document.querySelectorAll('.dash-reminder-row').length,3);
  await click([...document.querySelectorAll('.dash-agenda-tabs button')].find(b=>b.textContent.startsWith('Tasks')));await click(textButton('.dash-undo button','Undo'));assert.equal(document.querySelectorAll('.dash-widget').length,6);
  await click('[aria-label="Complete dashboard task Prepare for the workshop"]');
  state=await stored();assert.equal(state.tables.bullets.find(n=>n.id==='task').taskState,'DONE');
  assert.equal(state.tables.bullets.find(n=>n.id==='question').text,'A question');
  assert.equal(state.tables.bullets.find(n=>n.id==='answer').text,'An answer');
  assert.ok(state.web.calendarEvents.some(event=>event.title==='Workshop'));
  await click(textButton('.dash-page-actions button','Edit'));assert.ok(document.querySelector('.dash-widget-drag'));await click(textButton('.dash-page-actions button','Done editing'));assert.equal(document.querySelector('.dash-widget-drag'),null);
  containerWidth=360;await click([...document.querySelectorAll('.sidebar nav button')].find(button=>button.textContent.trim().startsWith('Notes')));await openDashboard();await wait(()=>document.querySelector('.dash-mobile-stack'));
  for(const name of ['Walk outside','Stretch','Drink water']){await input('[aria-label="New habit"]',name);await act(async()=>document.querySelector('.dash-habit-add').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));await click(textButton('.dash-habit-choice button','A simple check here'));}
  assert.equal(document.querySelectorAll('.dash-habit-today-row').length,4);
  await click(textButton('.dash-habits button','Show all 6 habits'));assert.equal(document.querySelectorAll('.dash-habit-today-row').length,6);
  await click('[aria-label="Options for Habits"]');await click(textButton('.dash-size-buttons button','Expanded'));
  assert.equal(document.querySelectorAll('.dash-habit-days button').length,7);
  const history=[...document.querySelectorAll('.dash-habit-days button')].at(-2),day=history.getAttribute('aria-label').split(' on ')[1];await click(history);
  await click(`[aria-label="Read for 10 minutes on ${day}"]`);assert.equal((await stored()).web.dashboard.checks['habit-read:'+day],true);
  await click(document.querySelector('.dash-habit-name'));await click(textButton('.dash-settings-form button','Archive habit'));
  assert.equal((await stored()).web.dashboard.habits['habit-read'].archived,true);
  await click('[aria-label="Options for World clock"]');assert.equal(document.querySelector('.dash-size-buttons button'),null,'content-sized clock has no ineffective phone size presets');await click(textButton('.dash-widget-menu button','Move later'));
  assert.ok(Object.values((await stored()).web.dashboard.widgets).some(w=>w.settings.mobileOrder!==undefined));
  for(const name of ['Pinboard','Quick access']){
   await click(textButton('.dash-page-actions button','Add widget'));
   await click('[aria-label="Add '+name+' widget"]');
  }
  assert.equal(document.querySelector('.dk-title').textContent,'Packing');
  await click('.dk-pin input');
  assert.equal((await stored()).tables.bullets.find(n=>n.id==='passport').text,'Passport #done');
  assert.deepEqual([...document.querySelectorAll('.dk-links strong')].map(el=>el.textContent),['Packing','#project']);
  await click(textButton('.dk-actions button','Review cards'));
  await wait(()=>document.querySelector('.flashcard'));
  assert.equal((await stored()).tables.study_sessions[0].mode,'SPACED');
 }finally{globalThis.setInterval=realInterval;Date.now=realNow;globalThis.Date=RealDate;if(app)await act(async()=>app.appRoot.unmount());dom.window.close();}
});
