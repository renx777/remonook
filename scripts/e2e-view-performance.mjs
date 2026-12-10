// Guest notebook only: never reads a signed-in workspace.
import {chromium} from '@playwright/test';import {build} from 'esbuild';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const url=process.env.VIEW_URL||'http://127.0.0.1:5293';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only');
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';import {ensureCalendarHierarchy} from './src/CalendarView.tsx';globalThis.fixture={data,bullet,ensureCalendarHierarchy}",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',loader:{'.css':'empty'},define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:process.env.VIEW_PHONE?{width:390,height:844}:{width:1440,height:1000},serviceWorkers:'block',...(process.env.VIEW_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})});
 await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
 await page.evaluate(async()=>{const {data,bullet,ensureCalendarHierarchy}=fixture;let nodes=Array.from({length:6000},(_,i)=>bullet('view-'+i,{position:i,text:'Research note '+i+' #topic'+i%80}));
 for(let i=0;i<365;i++){const date=new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10);nodes=ensureCalendarHierarchy(nodes,date).nodes;}
 let doc=data.withNodes(data.empty(),nodes);doc={...doc,web:{...doc.web,studyVersion:2}};await data.save(await data.load(),doc,'view performance fixture');});
 const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Profiler.enable');await cdp.send('Profiler.start');
 await page.reload();await page.locator('[data-node-id="view-0"]').waitFor();
 const startup=await page.evaluate(async()=>{await new Promise(requestAnimationFrame);return performance.now();});
 const {profile}=await cdp.send('Profiler.stop');await writeFile('/tmp/remo-startup-'+(process.env.VIEW_LABEL||'sample')+'.json',JSON.stringify(profile));
 const timings=[];
 for(const view of ['calendar','dashboard','notes','calendar','dashboard','notes']){
  if(process.env.VIEW_CONTENT_READY)await cdp.send('Profiler.start');
  timings.push(await page.evaluate(async ({view,content})=>{const start=performance.now();[...document.querySelectorAll((innerWidth<=760?'.mobile-nav':'.sidebar-nav')+' button')].find(b=>b.textContent.trim()===({calendar:'Calendar',dashboard:'Dashboard',notes:'Notes'})[view]).click();
   const ready=()=>view==='notes'?document.querySelector('[data-node-id="view-0"]'):view==='dashboard'?(content?document.querySelectorAll('.dash-grid-item').length===5:document.querySelector('.dash-grid-container')):document.querySelector('.calendar-day-title')&&(!content||document.querySelector('.timeline-axis'));
   while(!ready()){if(performance.now()-start>20000)throw Error('View not ready: '+view);await new Promise(requestAnimationFrame);}
   await new Promise(requestAnimationFrame);return {view,ms:performance.now()-start};},{view,content:!!process.env.VIEW_CONTENT_READY}));
  if(process.env.VIEW_CONTENT_READY){const {profile}=await cdp.send('Profiler.stop');await writeFile('/tmp/remo-view-'+view+'-'+timings.length+'-'+(process.env.VIEW_LABEL||'sample')+'.json',JSON.stringify(profile));}
 }
 console.log(JSON.stringify({readiness:process.env.VIEW_CONTENT_READY?'planner and all five default widgets':'view shell',startupMs:startup,timings},null,2));assert.equal(await page.locator('[data-node-id="view-0"]').count(),1);
 if(process.env.VIEW_ACCEPTANCE){
  // Wait until the view is showing: on staging the Dashboard chunk can arrive after a fixed pause, and a
  // late-loading view racing a newer tap is covered by the cold-navigation check below, not here.
  const pageOf={Notes:'notes',Dashboard:'dashboard',Calendar:'calendar'};
  const go=async label=>{await page.locator(process.env.VIEW_PHONE?'.mobile-nav':'.sidebar-nav').getByRole('button',{name:label,exact:true}).click();if(pageOf[label])await page.locator(`.app[data-page="${pageOf[label]}"]`).waitFor({timeout:30000});await page.waitForTimeout(80);};
  await page.locator('.outline-scroll').evaluate(el=>{el.scrollTop=12000;});await page.waitForTimeout(150);
  const top=await page.locator('.outline-scroll').evaluate(el=>el.scrollTop);
  await go('Dashboard');await page.locator('[aria-label="Quick capture note"]').waitFor();
  const capture=page.getByRole('textbox',{name:'Quick capture note',exact:true});await capture.fill('A draft survives resizing');
  await capture.evaluate(el=>{globalThis.__captureBeforeResize=el;});
  await page.setViewportSize(process.env.VIEW_PHONE?{width:340,height:844}:{width:1200,height:1000});
  await page.waitForTimeout(150);assert.equal(await capture.inputValue(),'A draft survives resizing');
  assert.equal(await capture.evaluate(el=>el===globalThis.__captureBeforeResize),true,'Resizing within a layout must not remount capture');
  if(!process.env.VIEW_PHONE){await page.setViewportSize({width:700,height:1000});await page.waitForTimeout(150);assert.equal(await capture.inputValue(),'A draft survives resizing','A desktop/phone layout switch must preserve the draft');}
  await page.setViewportSize(process.env.VIEW_PHONE?{width:390,height:844}:{width:1440,height:1000});await page.waitForTimeout(150);
  await page.locator('.dash-page-actions').getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('button',{name:'Done editing',exact:true}).click();
  assert.equal(await capture.inputValue(),'A draft survives resizing');await capture.fill('');
  await page.locator('.dashboard').evaluate(el=>{el.scrollTop=180;});await page.waitForTimeout(50);const dashboardTop=await page.locator('.dashboard').evaluate(el=>el.scrollTop);await go('Notes');
  await page.waitForFunction(expected=>Math.abs(document.querySelector('.outline-scroll').scrollTop-expected)<3,top);
  const target=await page.evaluate(()=>{const box=document.querySelector('.outline-scroll').getBoundingClientRect();return [...document.querySelectorAll('.outline-row')].find(el=>{const r=el.getBoundingClientRect();return r.top>=box.top&&r.bottom<box.bottom;})?.dataset.nodeId;});
  await go('Dashboard');await page.waitForFunction(top=>Math.abs(document.querySelector('.dashboard').scrollTop-top)<3,dashboardTop);await go('Notes');
  assert(target);await page.locator('[data-node-id="'+target+'"] [aria-label="Zoom into bullet"]').click();
  const title=page.getByRole('textbox',{name:'Zoomed node title',exact:true});await title.waitFor();const text=await title.inputValue();
  await go('Calendar');await page.locator('.calendar-day-title').waitFor();await go('Notes');await title.waitFor();assert.equal(await title.inputValue(),text);
  // Explicit breadcrumb navigation returns to the root on desktop and phone.
  await page.locator('.breadcrumbs').getByRole('button',{name:'Notes',exact:true}).click();await title.waitFor({state:'hidden'});
  await page.evaluate(fixture);await page.evaluate(async()=>{const {data,bullet}=fixture;let d=await data.load();d=data.withNodes(d,[...d.tables.bullets,bullet('shelf',{position:-1,text:'Test shelf #views',collapsed:true}),...Array.from({length:300},(_,i)=>bullet('shelf-'+i,{parentId:'shelf',position:i,text:'Film '+i}))]);d={...d,web:{...d.web,bulletViews:{...d.web.bulletViews,shelf:'grid'}}};await data.save(await data.load(),d,'collection fixture');});
  await page.reload();await page.locator('[data-node-id="shelf"] [aria-label="Zoom into bullet"]').click();await page.locator('.bullet-collection').waitFor();
  const search=page.getByRole('searchbox',{name:'Search this collection'});
  if(await search.count()){
   await search.fill('Film 2');await go('Dashboard');await go('Notes');await page.locator('.bullet-collection').waitFor();assert.equal(await search.inputValue(),'Film 2');
  }else throw Error('Collection search control not found');
  console.log('View state: outline scroll, scope, explicit home navigation and collection search recovery passed.');
  // A slow, first-ever module request must retain usable Notes. A newer
  // navigation wins even if that earlier request finishes afterwards.
  const cold=await browser.newContext({viewport:process.env.VIEW_PHONE?{width:390,height:844}:{width:1440,height:1000},serviceWorkers:'block',...(process.env.VIEW_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})});
  let release,received;const requested=new Promise(resolve=>{received=resolve;});
  try{
   const coldPage=await cold.newPage();await coldPage.route('**/assets/Dashboard-*.js',async route=>{received();await new Promise(resolve=>{release=resolve;});await route.continue().catch(()=>{});});
   await coldPage.goto(url+'/#app');await coldPage.locator('.outline-scroll').waitFor();
   const nav=coldPage.locator(process.env.VIEW_PHONE?'.mobile-nav':'.sidebar-nav');
   await nav.getByRole('button',{name:'Dashboard',exact:true}).click();
   let timeout;try{await Promise.race([requested,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Dashboard module was not requested')),20000);})]);}finally{clearTimeout(timeout);}
   await coldPage.waitForTimeout(50);assert.equal(await coldPage.locator('.outline-scroll').isVisible(),true,'Notes stay visible while Dashboard loads');
   await nav.getByRole('button',{name:'Calendar',exact:true}).click();await coldPage.locator('.cal-tasks').waitFor();
   release();await coldPage.waitForTimeout(250);assert.equal(await coldPage.locator('.calendar-day-title').isVisible(),true,'A late Dashboard load must not undo newer navigation');
  }finally{release?.();await cold.close();}
  console.log('Cold navigation: existing Notes retained during delayed loading; newer Calendar navigation wins.');
 }

}finally{await browser.close();}
