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
  timings.push(await page.evaluate(async view=>{const start=performance.now();[...document.querySelectorAll((innerWidth<=760?'.mobile-nav':'.sidebar-nav')+' button')].find(b=>b.textContent.trim()===({calendar:'Calendar',dashboard:'Dashboard',notes:'Notes'})[view]).click();
   const ready=()=>view==='notes'?document.querySelector('[data-node-id="view-0"]'):view==='dashboard'?document.querySelector('.dash-grid-container'):document.querySelector('.calendar-day-title');
   while(!ready()){if(performance.now()-start>20000)throw Error('View not ready: '+view);await new Promise(requestAnimationFrame);}
   await new Promise(requestAnimationFrame);return {view,ms:performance.now()-start};},view));
 }
 console.log(JSON.stringify({startupMs:startup,timings},null,2));assert.equal(await page.locator('[data-node-id="view-0"]').count(),1);
 if(process.env.VIEW_ACCEPTANCE){
  const go=async label=>{await page.locator(process.env.VIEW_PHONE?'.mobile-nav':'.sidebar-nav').getByRole('button',{name:label,exact:true}).click();await page.waitForTimeout(80);};
  await page.locator('.outline-scroll').evaluate(el=>{el.scrollTop=12000;});await page.waitForTimeout(150);
  const top=await page.locator('.outline-scroll').evaluate(el=>el.scrollTop);
  await go('Dashboard');await page.locator('.dash-grid-container').waitFor();await page.locator('.dashboard').evaluate(el=>{el.scrollTop=180;});await page.waitForTimeout(50);const dashboardTop=await page.locator('.dashboard').evaluate(el=>el.scrollTop);await go('Notes');
  await page.waitForFunction(expected=>Math.abs(document.querySelector('.outline-scroll').scrollTop-expected)<3,top);
  const target=await page.evaluate(()=>{const box=document.querySelector('.outline-scroll').getBoundingClientRect();return [...document.querySelectorAll('.outline-row')].find(el=>{const r=el.getBoundingClientRect();return r.top>=box.top&&r.bottom<box.bottom;})?.dataset.nodeId;});
  await go('Dashboard');await page.waitForFunction(top=>Math.abs(document.querySelector('.dashboard').scrollTop-top)<3,dashboardTop);await go('Notes');
  assert(target);await page.locator('[data-node-id="'+target+'"] [aria-label="Zoom into bullet"]').click();
  const title=page.getByRole('textbox',{name:'Zoomed node title',exact:true});await title.waitFor();const text=await title.inputValue();
  await go('Calendar');await page.locator('.calendar-day-title').waitFor();await go('Notes');await title.waitFor();assert.equal(await title.inputValue(),text);
  // Explicit breadcrumb navigation returns to the root on desktop and phone.
  await page.locator('.breadcrumbs').getByRole('button',{name:'My notes',exact:true}).click();await title.waitFor({state:'hidden'});
  await page.evaluate(fixture);await page.evaluate(async()=>{const {data,bullet}=fixture;let d=await data.load();d=data.withNodes(d,[...d.tables.bullets,bullet('shelf',{position:-1,text:'Test shelf #views',collapsed:true}),...Array.from({length:300},(_,i)=>bullet('shelf-'+i,{parentId:'shelf',position:i,text:'Film '+i}))]);d={...d,web:{...d.web,bulletViews:{...d.web.bulletViews,shelf:'grid'}}};await data.save(await data.load(),d,'collection fixture');});
  await page.reload();await page.locator('[data-node-id="shelf"] [aria-label="Zoom into bullet"]').click();await page.locator('.bullet-collection').waitFor();
  const search=page.getByRole('searchbox',{name:'Search this collection'});
  if(await search.count()){
   await search.fill('Film 2');await go('Dashboard');await go('Notes');await page.locator('.bullet-collection').waitFor();assert.equal(await search.inputValue(),'Film 2');
  }else throw Error('Collection search control not found');
  console.log('View state: outline scroll, scope, explicit home navigation and collection search recovery passed.');
 }

}finally{await browser.close();}
