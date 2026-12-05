// Meeting notes and AI fill for Traits, in a fresh guest workspace with a (fake) personal Gemini key.
// Every Gemini request is answered by this script, so nothing reaches Google or RemoNook's AI.
// Usage: node scripts/e2e-meeting-traits.mjs  (MEETING_URL defaults to a local dev server)
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';

const url=process.env.MEETING_URL||'http://127.0.0.1:5199';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Only local or staging guest checks are supported.');
const shots=process.env.MEETING_SHOTS||'';if(shots)mkdirSync(shots,{recursive:true});
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.meetingFixture={data,bullet};",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});

const TRANSCRIPT='[0:00] Ann: Welcome everyone. We need to choose the launch date.\n[0:20] Bo: Friday works for me. I will draft the announcement by Thursday.\n[0:45] Ann: Agreed, we launch on Friday.';
const SUMMARY={title:'Launch sync',summary:['The team chose a launch date'],decisions:['Launch on Friday'],actions:[{text:'Draft the announcement',owner:'Bo',due:'2026-12-10'}],topics:[{title:'Launch date',points:['Friday works for Bo']}],participants:['Ann','Bo']};
const geminiReply=text=>({candidates:[{content:{parts:[{text}]},finishReason:'STOP'}]});
const seen={transcribe:0,summary:0,fill:0};

try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:900},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',permissions:['microphone']});
 await context.addInitScript(()=>{localStorage.setItem('remo-ai-provider','gemini');localStorage.setItem('remo-movie-key-gemini','test-gemini-key');});
 await context.route('https://generativelanguage.googleapis.com/**',async route=>{
  const body=route.request().postData()||'',json=JSON.parse(body||'{}'),parts=json.contents?.[0]?.parts||[];
  assert.equal(route.request().headers()['x-goog-api-key'],'test-gemini-key');
  if(parts.some(p=>p.inlineData?.mimeType?.startsWith('audio/'))){seen.transcribe++;assert.ok(parts.find(p=>p.inlineData).inlineData.data.length>100);return route.fulfill({json:geminiReply(TRANSCRIPT)});}
  if(body.includes('short meeting title')){seen.summary++;assert.match(body,/Friday works for me/);return route.fulfill({json:geminiReply(JSON.stringify(SUMMARY))});}
  if(body.includes('Fill the listed fields')){seen.fill++;assert.doesNotMatch(body,/Rating/);const data=JSON.parse(body.match(/\{\\"collection.*?\}\]\}(?=")/)?.[0]?.replace(/\\"/g,'"')||'{"items":[]}');
   const known={Heat:{Director:'Michael Mann'},Alien:{Director:'Ridley Scott',Year:'1979'}};
   return route.fulfill({json:geminiReply(JSON.stringify({items:data.items.map(it=>({n:it.n,values:known[it.title]||{}}))}))});}
  return route.fulfill({status:400,json:{error:{message:'unexpected request'}}});
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
 await page.evaluate(async()=>{const {data,bullet}=globalThis.meetingFixture;const n=[bullet('work',{text:'Work'}),bullet('films',{position:1,text:'Films #views'})];
  const item=(id,title,rows,pos)=>{n.push(bullet(id,{text:title,parentId:'films',position:pos}),bullet(id+'-t',{text:'Traits',traitsBlock:true,parentId:id,position:0}));rows.forEach((r,i)=>n.push(bullet(id+'-r'+i,{text:r,parentId:id+'-t',position:i})));};
  item('inception','Inception',['Director: Christopher Nolan','Year: 2010','Rating: 5'],0);item('heat','Heat',['Director:','Year: 1995','Rating:'],1);item('alien','Alien',['Director:','Year:','Rating:'],2);
  const d=data.withNodes(data.empty(),n);d.web.bulletViews={films:'table'};await data.save(await data.load(),d,'meeting and AI fill fixture');});
 await page.reload();await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);

 const openMeeting=async()=>{
  if(!mobile){const row=page.locator('[data-node-id="work"]').first();await row.hover();await row.getByRole('button',{name:'Bullet actions'}).filter({visible:true}).first().click();await page.getByRole('button',{name:'Meeting notes…'}).click();return;}
  // Phone: the slash command in the bullet's editor.
  await page.getByText('Work',{exact:true}).first().tap();const ed=page.locator('.tiptap:focus');await ed.waitFor();await page.keyboard.press('End');
  await page.keyboard.type(' /meeting',{delay:20});await page.getByRole('option',{name:/Meeting notes/}).first().waitFor();await page.keyboard.press('Enter');
 };
 // 1. Meeting notes from a pasted transcript, under "Work" (bullet menu → Meeting notes…).
 const work=page.locator('.bullet-row,.bullet').filter({hasText:/^Work$/}).first();
 await openMeeting();
 const dialog=page.getByRole('dialog',{name:'Meeting notes'});await dialog.waitFor();
 await dialog.getByRole('radio',{name:'Paste a transcript'}).click();
 await dialog.getByPlaceholder('Paste the transcript here').fill(TRANSCRIPT);
 if(shots)await page.screenshot({path:join(shots,`meeting-paste-${mobile?'phone':'desktop'}.png`)});
 await dialog.getByRole('button',{name:'Summarise'}).click();
 await dialog.getByLabel('Action 1',{exact:true}).waitFor();
 assert.equal(await dialog.getByLabel('Owner of action 1').inputValue(),'Bo');assert.equal(await dialog.getByLabel('Due date of action 1').inputValue(),'2026-12-10');
 await dialog.getByRole('button',{name:'Add an action'}).click();await dialog.getByLabel('Action 2',{exact:true}).fill('Book the launch room');
 if(shots)await page.screenshot({path:join(shots,`meeting-review-${mobile?'phone':'desktop'}.png`)});
 await dialog.getByRole('button',{name:'Add meeting notes'}).click();await dialog.waitFor({state:'detached'});
 await page.getByText(/Meeting notes added with 2 tasks/).waitFor();
 const saved=await page.evaluate(async()=>{const {data}=globalThis.meetingFixture;let b=[],m;for(let i=0;i<40&&!m;i++){b=(await data.load()).tables.bullets;m=b.find(x=>x.parentId==='work');if(!m)await new Promise(r=>setTimeout(r,250));}const kids=id=>b.filter(x=>x.parentId===id).sort((a,c)=>a.position-c.position);return {title:m?.text,sections:kids(m?.id).map(x=>x.text),actions:kids(kids(m?.id).find(x=>x.text==='Next actions')?.id).map(x=>[x.text,x.taskState]),transcript:kids(m?.id).find(x=>x.text==='Transcript')?.collapsed};});
 assert.match(saved.title,/^Launch sync · \d{4}-\d{2}-\d{2}$/);
 assert.deepEqual(saved.sections,['Traits','Summary','Decisions','Next actions','Discussion','Transcript']);
 assert.deepEqual(saved.actions,[['Draft the announcement — Bo (due 2026-12-10)','TODO'],['Book the launch room','TODO']]);assert.equal(saved.transcript,true);

 // 2. Upload a recording (a short WAV): Gemini transcribes it; the transcript can be edited.
 await openMeeting();
 await dialog.getByRole('radio',{name:'Upload a recording'}).click();
 const wav=(()=>{const rate=8000,n=rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/8)*8000),44+i*2);return b;})();
 await dialog.locator('input[type=file]').setInputFiles({name:'standup.wav',mimeType:'audio/wav',buffer:wav});
 await dialog.getByLabel(/Transcript · you can correct it/).waitFor();
 assert.match(await dialog.getByLabel(/Transcript · you can correct it/).inputValue(),/Friday works for me/);
 await dialog.getByRole('button',{name:'Close meeting notes'}).click();

 // 3. Record with the fake microphone: timer runs, Stop sends the recording to Gemini.
 await openMeeting();
 const draftBanner=dialog.getByRole('button',{name:'Discard'});if(await draftBanner.isVisible().catch(()=>false))await draftBanner.click();
 await dialog.getByRole('button',{name:'Start recording'}).click();
 await dialog.getByText('Recording',{exact:true}).waitFor();await page.waitForTimeout(2200);
 assert.match(await dialog.locator('.meeting-clock strong').textContent(),/^0:0[2-9]$/);
 if(shots)await page.screenshot({path:join(shots,`meeting-recording-${mobile?'phone':'desktop'}.png`)});
 await dialog.getByRole('button',{name:'Pause'}).click();await dialog.getByText('Paused',{exact:true}).waitFor();await dialog.getByRole('button',{name:'Resume'}).click();
 await dialog.getByRole('button',{name:'Stop and transcribe'}).click();
 await dialog.getByLabel(/Transcript · you can correct it/).waitFor();
 await dialog.getByRole('button',{name:'Close meeting notes'}).click();

 // 4. AI fill for the Films collection: Director and Year offered, Rating never; review, then apply.
 await page.locator('[data-node-id="films"] [aria-label="Zoom into bullet"]').first().click();
 await page.getByRole('button',{name:'Properties',exact:true}).click();
 await page.getByRole('button',{name:'Fill with AI'}).click();
 const fill=page.getByRole('dialog',{name:'Fill with AI'});await fill.waitFor();
 assert.deepEqual(await fill.locator('.trait-fill-chip').allInnerTexts(),['Director','Year\nnumber']);
 await fill.getByRole('button',{name:'Suggest values'}).click();
 await fill.getByText('AI can be wrong. Check each value before applying.').waitFor();
 assert.equal(await fill.locator('.trait-fill-review>li').count(),2);
 if(shots)await page.screenshot({path:join(shots,`trait-fill-review-${mobile?'phone':'desktop'}.png`)});
 await fill.locator('.trait-fill-review li li').filter({hasText:'Year'}).getByRole('checkbox').uncheck();
 await fill.getByRole('button',{name:'Apply 2 values'}).click();
 await fill.getByText('Filled 2 values in 2 items. Undo is available.').waitFor();
 await fill.getByRole('button',{name:'Close Fill with AI'}).click();
 const traits=await page.evaluate(async()=>{const {data}=globalThis.meetingFixture;let b=[];for(let i=0;i<40;i++){b=(await data.load()).tables.bullets;if(b.some(x=>x.parentId==='heat-t'&&x.text==='Director: Michael Mann'))break;await new Promise(r=>setTimeout(r,250));}const row=(id,k)=>b.find(x=>x.parentId===id+'-t'&&x.text.startsWith(k+':'))?.text;return [row('heat','Director'),row('alien','Director'),row('alien','Year'),row('heat','Rating')];});
 assert.deepEqual(traits,['Director: Michael Mann','Director: Ridley Scott','Year:','Rating:']);
 assert.deepEqual(errors,[]);
 await context.close();
}}finally{await browser.close();}
assert.ok(seen.transcribe>=4&&seen.summary>=2&&seen.fill>=2,JSON.stringify(seen));
console.log('Meeting notes and AI fill passed on desktop (light) and phone (dark):',JSON.stringify(seen));
