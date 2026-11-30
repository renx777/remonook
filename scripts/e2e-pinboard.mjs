// Guest-only acceptance: never accesses a signed-in notebook or production.
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const url=process.env.PINBOARD_URL||'http://127.0.0.1:5300';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging guest tests only');
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.pinFixture={data,bullet};",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',serviceWorkers:'block',...process.env.PINBOARD_IGNORE_TLS?{ignoreHTTPSErrors:true}:{}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
 await page.evaluate(async()=>{const {data,bullet}=pinFixture;let d=data.withNodes(data.empty(),[
 bullet('trip',{text:'A weekend away #pin #travel',position:0}),bullet('pack',{parentId:'trip',text:'Pack a notebook',taskState:'TODO'}),bullet('place',{parentId:'trip',position:1,text:'Find somewhere quiet',listType:'ORDERED'}),bullet('nested',{parentId:'place',text:'Near the hills'}),
 bullet('ideas',{text:'Small things worth keeping #pin #ideas',position:1}),...Array.from({length:12},(_,i)=>bullet('idea-'+i,{parentId:'ideas',position:i,text:'A thought for tomorrow '+i})),
 bullet('reading',{text:'Reading list #pin #views',position:2}),bullet('book',{parentId:'reading',text:'The Creative Act'}),bullet('archived',{text:'Last season #pin',position:3}),bullet('code',{text:'#pin',codeLanguage:'js',position:4})]);
 d={...d,web:{...d.web,pinboard:{version:1,cards:{trip:{color:'yellow',rank:0},ideas:{color:'purple',rank:1},reading:{color:'teal',rank:2},archived:{archived:true}}},bulletViews:{reading:'grid'}}};await data.save(await data.load(),d,'Pinboard synthetic acceptance');});
 await page.reload();await page.locator('.app').waitFor();
 const go=async()=>{if(mobile){await page.locator('.mobile-nav').getByRole('button',{name:/More|Pinboard/}).click();await page.getByRole('menuitem',{name:'Pinboard',exact:true}).click();}else await page.locator('.sidebar-nav').getByRole('button',{name:'Pinboard',exact:true}).click();await page.getByRole('heading',{name:'Pinboard',exact:true}).waitFor();};
 await go();await page.locator('[data-pin-id="trip"]').waitFor();assert.equal(await page.locator('.pin-card-wrap').count(),3);
 const card=id=>page.locator('[data-pin-id="'+id+'"]');
 await card('ideas').getByText('+4 more bullets',{exact:true}).waitFor();
 await card('trip').getByRole('checkbox',{name:'Complete Pack a notebook'}).check();
 await card('trip').getByRole('button',{name:/^Edit A weekend away/}).click();
 const dialog=page.getByRole('dialog',{name:'Pinned note'});await dialog.waitFor();await dialog.getByText('Near the hills',{exact:true}).waitFor();
 await dialog.locator('[data-node-id="pack"] .text-button').click();await dialog.locator('.tiptap').waitFor();await page.keyboard.press('End');await page.keyboard.type(' today');await page.keyboard.press('Escape');
 if(process.env.PINBOARD_SCREENSHOTS){await mkdir(process.env.PINBOARD_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.PINBOARD_SCREENSHOTS+'/'+(mobile?'phone-editor':'desktop-editor')+'.png'});}
 const title=dialog.getByRole('textbox',{name:'Zoomed node title'});await title.focus();await title.fill('A quieter weekend #pin #travel');await title.press('Tab');
 await dialog.getByRole('button',{name:'Done',exact:true}).click();await card('trip').getByRole('button',{name:/^Edit A quieter weekend/}).waitFor();
 await card('reading').getByRole('button',{name:/^Edit Reading list/}).click();await dialog.locator('.outline-row').waitFor();assert.equal(await dialog.locator('.bullet-collection').count(),0);await dialog.getByRole('button',{name:'Done',exact:true}).click();
 await page.getByRole('searchbox',{name:'Search pinned notes'}).fill('hills');assert.equal(await page.locator('.pin-card-wrap').count(),1);await page.getByRole('searchbox',{name:'Search pinned notes'}).fill('');
 await page.getByLabel('Filter pinned notes by tag').selectOption('ideas');await card('ideas').waitFor();assert.equal(await page.locator('.pin-card-wrap').count(),1);await page.getByLabel('Filter pinned notes by tag').selectOption('');
 await card('trip').getByLabel('Card colour',{exact:true}).click();await card('trip').getByRole('button',{name:'Blue card',exact:true}).click();assert.equal(await card('trip').locator('.pin-card').getAttribute('data-bullet-color'),'blue');await card('trip').getByLabel('Card colour',{exact:true}).click();
 await card('trip').getByLabel('Move card',{exact:true}).click();await card('trip').getByRole('button',{name:'Move later',exact:true}).click();assert.equal(await page.locator('.pin-card-wrap').first().getAttribute('data-pin-id'),'ideas');
 await card('trip').getByRole('button',{name:'Archive card',exact:true}).click();await card('trip').waitFor({state:'hidden'});await page.getByRole('button',{name:'Archive',exact:true}).click();await card('trip').getByRole('button',{name:'Restore card'}).click();await page.getByRole('button',{name:/^Pinned /}).click();await card('trip').waitFor();
 if(!mobile){
  const before=await page.locator('.pin-card-wrap').evaluateAll(els=>els.map(el=>el.dataset.pinId)),handle=card('reading').getByRole('button',{name:/^Reorder Reading list/});
  await handle.focus();await page.keyboard.press('Space');await page.locator('[data-pin-id="reading"].is-dragging').waitFor();
  // KeyboardSensor installs its document listener in the next task, after activation.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0))));
  // Masonry has no fixed rows. Wait for the sensor to announce an actual target,
  // rather than assuming a particular neighbour or dropping during activation.
  let moved=false;
  for(const key of ['ArrowLeft','ArrowUp','ArrowRight','ArrowDown']){
   await page.keyboard.press(key);
   try{await page.waitForFunction(()=>{const text=document.querySelector('[id^="DndLiveRegion"]')?.textContent||'';return /over droppable area (?!reading\.)/.test(text);},null,{timeout:1500});moved=true;break;}catch{}
  }
  assert(moved,'Keyboard drag reaches another card');await page.keyboard.press('Space');
  await page.waitForFunction(ids=>JSON.stringify([...document.querySelectorAll('.pin-card-wrap')].map(el=>el.dataset.pinId))!==JSON.stringify(ids),before);
 }

 await page.getByRole('button',{name:'Take a note…',exact:true}).click();await page.getByRole('textbox',{name:'Note title',exact:true}).fill('A new checklist');await page.getByRole('textbox',{name:'Note text',exact:true}).fill('Tea\n[x] Bread');await page.getByRole('checkbox',{name:'Checklist',exact:true}).check();await page.getByRole('button',{name:'Keep draft',exact:true}).click();
 await page.reload();await page.locator('.app').waitFor();await go();await page.getByRole('button',{name:'Resume note draft…',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Note text',exact:true}).inputValue(),'Tea\n[x] Bread');await page.getByRole('button',{name:'Add note',exact:true}).click();await dialog.waitFor();await dialog.getByRole('button',{name:'Done',exact:true}).click();
 const fresh=page.locator('.pin-card-wrap').filter({hasText:'A new checklist'});await fresh.getByRole('checkbox',{name:'Complete Bread'}).waitFor();assert.equal(await fresh.getByRole('checkbox',{name:'Complete Bread'}).isChecked(),true);await fresh.getByText('Inbox',{exact:true}).waitFor();
 if(process.env.PINBOARD_SCREENSHOTS){await mkdir(process.env.PINBOARD_SCREENSHOTS,{recursive:true});await page.screenshot({path:process.env.PINBOARD_SCREENSHOTS+'/'+(mobile?'phone-dark':'desktop-light')+'.png',fullPage:true});}
 await fresh.getByRole('button',{name:'Unpin note'}).click();await fresh.waitFor({state:'hidden'});
 await page.evaluate(fixture);await page.waitForFunction(async()=>(await pinFixture.data.load()).tables.bullets.some(n=>n.text.trim()==='A new checklist'));await page.waitForTimeout(350);const saved=await page.evaluate(async()=>{const d=await pinFixture.data.load();return {trip:d.tables.bullets.find(n=>n.id==='trip'),pack:d.tables.bullets.find(n=>n.id==='pack'),created:d.tables.bullets.filter(n=>n.text.includes('A new checklist')),view:d.web.bulletViews.reading};});assert.equal(saved.pack.taskState,'DONE');assert.equal(saved.pack.text,'Pack a notebook today');assert.equal(saved.trip.text,'A quieter weekend #pin #travel');assert.equal(saved.created.length,1);assert(!saved.created[0].text.includes('#pin'));assert.equal(saved.view,'grid');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);console.log(`Pinboard ${mobile?'phone dark':'desktop light'}: previews, live title/checklist, forced outline, search/tags, colours, reorder, archive/restore, draft reload, Inbox and unpin passed`);await context.close();
}}finally{await browser.close();}
