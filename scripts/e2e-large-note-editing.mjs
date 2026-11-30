// Isolated guest fixtures only. No signed-in notes are read or changed.
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const url=process.env.EDITING_URL||'http://127.0.0.1:5292';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only');
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.fixture={data,bullet}",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{
for(const phone of [false,true]){
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:1000},isMobile:phone,hasTouch:phone,colorScheme:phone?'dark':'light',serviceWorkers:'block',...(process.env.EDITING_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://editing.example.test/**',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="480" height="320" fill="gray"/></svg>'}));
 await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
 await page.evaluate(async heavy=>{const {data,bullet}=fixture;
 const nodes=[bullet('notebook',{text:'Large notebook',collapsed:false}),...Array.from({length:6000},(_,i)=>bullet('edit-'+i,{parentId:'notebook',position:i,text:i===0?'Editable beginning':i===1?Array.from({length:35},(_,n)=>'Line '+n+' with enough words to wrap in a narrow editor.').join('\n'):'Research '+i+' '+(i%7===0?'A variable height note with several lines of detailed material. '.repeat(10):'Notes about learning #topic'+i%80)}))];
 if(heavy){nodes.find(n=>n.id==='edit-2').text='https://editing.example.test/image.svg';nodes.find(n=>n.id==='edit-3').parentId='edit-2';}
 await data.save(await data.load(),data.withNodes(data.empty(),nodes),'large editing fixture');},!process.env.EDITING_BENCHMARK);
 await page.reload();await page.locator('[data-node-id="notebook"] [aria-label="Zoom into bullet"]').click();
 const client=await context.newCDPSession(page);await client.send('Emulation.setCPUThrottlingRate',{rate:4});
 const row=page.locator('[data-node-id="edit-0"]');await row.locator('.text-button').click();const editor=row.locator('.tiptap');await editor.waitFor();await page.keyboard.press('End');
 if(process.env.EDITING_BENCHMARK){
 await page.evaluate(()=>{globalThis.frames=[];globalThis.tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:false});document.addEventListener('keydown',()=>{const start=performance.now();requestAnimationFrame(()=>frames.push(performance.now()-start));},true);});
 await client.send('Profiler.enable');await client.send('Profiler.start');
 await page.keyboard.type(' Typing should remain smooth while notes save and surrounding views update.',{delay:45});
 await page.waitForTimeout(300);
 const {profile}=await client.send('Profiler.stop');const path='/tmp/remo-editing-'+(phone?'phone':'desktop')+'-'+(process.env.EDITING_LABEL||'sample')+'.json';await writeFile(path,JSON.stringify(profile));
 const metrics=await page.evaluate(()=>{const sorted=frames.toSorted((a,b)=>a-b);return{median:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1),longTasks:tasks.length}});
 console.log(JSON.stringify({phone,...metrics,profile:path}));
 }
 assert((await editor.textContent()).startsWith('Editable beginning'));
 if(!process.env.EDITING_BENCHMARK){
  const rapid=' Quick edits survive immediate commands.';
  await page.keyboard.type(rapid);
  await page.keyboard.press('Control+s');
  await page.waitForFunction(()=>document.querySelector('.save-status')?.title.includes('Saved'));
  await page.evaluate(fixture);
  assert.equal(await page.evaluate(async()=>(await fixture.data.load()).tables.bullets.find(n=>n.id==='edit-0').text),'Editable beginning'+rapid);
  await page.keyboard.press('Control+z');
  await page.waitForFunction(()=>document.querySelector('[data-node-id="edit-0"] .tiptap')?.textContent==='Editable beginning');
  await page.keyboard.press('Control+Shift+z');
  await page.waitForFunction(()=>document.querySelector('[data-node-id="edit-0"] .tiptap')?.textContent.endsWith('immediate commands.'));
  await page.keyboard.press('Escape');
  const long=page.locator('[data-node-id="edit-1"] .text-button');await long.waitFor();
  const box=await long.boundingBox();await page.mouse.click(box.x+35,box.y+10);
  await page.locator('[data-node-id="edit-1"] .tiptap').waitFor();
  await page.waitForTimeout(150);
  const caret=await page.evaluate(()=>{const selection=getSelection(),r=selection?.rangeCount?selection.getRangeAt(0).getBoundingClientRect():null,s=document.querySelector('.outline-scroll').getBoundingClientRect();return{caret:r&&{top:r.top,bottom:r.bottom},viewport:{top:s.top,bottom:s.bottom},scroll:document.querySelector('.outline-scroll').scrollTop};});
  console.log(JSON.stringify({phone,longCaret:caret}));
  assert(caret.caret&&caret.caret.top>=caret.viewport.top&&caret.caret.bottom<=caret.viewport.bottom,'A tall bullet must not scroll its selected line off screen');
  const longEditor=page.locator('[data-node-id="edit-1"] .tiptap');
  const ensureCaret=async()=>{
   await page.waitForFunction(()=>{
    const selection=getSelection();if(!selection?.focusNode)return false;
    const range=document.createRange();range.setStart(selection.focusNode,selection.focusOffset);range.collapse(true);
    const rect=range.getBoundingClientRect(),box=document.querySelector('.outline-scroll').getBoundingClientRect(),dock=document.querySelector('.mobile-edit-dock')?.getBoundingClientRect();
    return rect.height>0&&rect.top>=box.top&&rect.bottom<=Math.min(box.bottom,dock?.top||Infinity);
   });
  };
  if(phone){await page.setViewportSize({width:390,height:450});await ensureCaret();}
  await page.keyboard.type(' Edited ');
  await client.send('Input.imeSetComposition',{text:'日本',selectionStart:2,selectionEnd:2});
  await client.send('Input.insertText',{text:'日本語'});
  assert((await longEditor.textContent()).includes('Edited 日本語'));
  await ensureCaret();
  const selection=await longEditor.evaluate(el=>el.editor.state.selection.from);
  await page.locator('.outline-scroll').evaluate(el=>{el.scrollTop=25000;});
  await page.waitForTimeout(200);
  assert.equal(await longEditor.count(),1,'Offscreen editor stays mounted');
  assert.equal(await longEditor.evaluate(el=>el.editor.state.selection.from),selection);
  await page.locator('.outline-scroll').evaluate(el=>{el.scrollTop=0;});
  await page.waitForTimeout(200);
  assert((await longEditor.textContent()).includes('Edited 日本語'));
  await page.keyboard.press('Control+s');
  await page.evaluate(fixture);
  await page.waitForFunction(async()=> (await fixture.data.load()).tables.bullets.find(n=>n.id==='edit-1').text.includes('Edited 日本語'));
  await page.reload();await page.locator('[data-node-id="edit-1"]').waitFor();
  await page.evaluate(fixture);
  assert((await page.evaluate(async()=>(await fixture.data.load()).tables.bullets.find(n=>n.id==='edit-1').text)).includes('Edited 日本語'));
  const imageTop=await page.locator('[data-node-id="edit-1"]').evaluate(el=>parseFloat(el.style.top)+el.getBoundingClientRect().height);
  await page.locator('.outline-scroll').evaluate((el,top)=>{el.scrollTop=top;},imageTop);
  await page.locator('[data-node-id="edit-2"] img').waitFor();
  await page.waitForFunction(()=>{
   const image=document.querySelector('[data-node-id="edit-2"] img'),row=image?.closest('.outline-row'),next=document.querySelector('[data-node-id="edit-3"]');
   return image?.complete&&image.naturalWidth>0&&next&&Math.abs(row.getBoundingClientRect().bottom-next.getBoundingClientRect().top)<=2;
  });
  console.log((phone?'Phone':'Desktop')+': rapid save, undo/redo, tall bullet caret, viewport resize, composition, scroll retention, reload and image/child layout passed.');

 }

 assert.deepEqual(errors,[]);await context.close();
}
}finally{await browser.close();}
