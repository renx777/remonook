// Speak or paste, live #query blocks and the local graph (docs/INBOX.md, docs/QUERY-BLOCKS.md). Guest data only.
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {build} from 'esbuild';
const url=process.env.PKM_URL||'http://127.0.0.1:5199';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.pkmFixture={data,bullet};",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',...(process.env.PKM_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 const shot=async name=>{if(process.env.PKM_SCREENSHOTS)await page.screenshot({path:`${process.env.PKM_SCREENSHOTS}-${mobile?'phone':'desktop'}-${name}.png`});};
 const noOverflow=async where=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal page overflow: '+where);
 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();await page.locator('.outline-scroll').waitFor();
 // Isolated guest fixture: a project with tasks, a #query block, and linked notes.
 await page.evaluate(fixture);
 await page.evaluate(async()=>{const {data,bullet}=globalThis.pkmFixture;const d=data.withNodes(data.empty(),[
  bullet('proj',{text:'Project Atlas #work'}),bullet('t1',{text:'Draft the brief',parentId:'proj',taskState:'TODO'}),bullet('t2',{text:'Book the venue',parentId:'proj',position:1,taskState:'TODO'}),bullet('t3',{text:'Old thing',parentId:'proj',position:2,taskState:'DONE'}),
  bullet('q',{text:'#query is:todo',position:1}),
  bullet('beta',{text:'Beta notes, see [[Project Atlas|proj]]',position:2}),bullet('gamma',{text:'Gamma links [[Beta|beta]]',position:3})]);
  await data.save(await data.load(),d,'isolated pkm fixture');});
 await page.reload();await page.locator('.outline-scroll').waitFor();

 // Live query block: two open tasks, then a third appears without a reload, and a result opens its bullet.
 const block=page.getByRole('region',{name:'Query results for is:todo'});await block.waitFor();
 await block.getByText('Query · 2 matches',{exact:true}).waitFor();
 assert.equal(await block.getByRole('listitem').count(),2,'Two open tasks');assert.match(await block.innerText(),/Project Atlas/,'Results show their path');
 await page.getByRole('checkbox',{name:'Complete Book the venue',exact:true}).click();await block.getByText('Query · 1 match',{exact:true}).waitFor();
 await noOverflow('query');await shot('query');
 await block.getByRole('button',{name:/Draft the brief/}).click();

 // Local graph: open Project Atlas, expand Connections, see Beta (backlink), Gamma (second hop) and #work; Beta opens.
 await page.getByRole('textbox',{name:'Zoomed node title'}).and(page.locator('[value="Draft the brief"], *')).first().waitFor();
 await page.getByText('Project Atlas #work',{exact:true}).first().click();
 await page.locator('.backlinks-panel summary').click();
 const graph=page.getByRole('figure',{name:/^Local graph/});await graph.waitFor();
 for(const name of ['Project Atlas #work','#work'])await graph.getByRole('button',{name,exact:true}).waitFor();
 await graph.getByRole('button',{name:/^Beta notes/}).waitFor();await graph.getByRole('button',{name:/^Gamma links/}).waitFor();
 await noOverflow('graph');await shot('graph');
 await graph.getByRole('button',{name:/^Beta notes/}).click();await page.locator('.backlinks-panel summary').waitFor();
 assert.match(await page.getByRole('textbox',{name:'Zoomed node title'}).inputValue().catch(async()=>page.locator('.zoomed-title-input').innerText()),/Beta notes/);

 // Speak or paste: a pasted ramble becomes a task, a reminder and an Inbox note after review.
 if(mobile)await page.getByRole('button',{name:'Open navigation',exact:true}).click();
 await page.locator('.sidebar-nav').filter({visible:true}).getByRole('button',{name:/^Inbox/}).click();
 await page.getByRole('button',{name:'Speak or paste',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Speak or paste'});await dialog.waitFor();
 await dialog.getByText('Sign in to dictate',{exact:false}).waitFor();
 await dialog.getByLabel('Transcript').fill('Buy oat milk tomorrow. Remind me to call the dentist tomorrow at 3pm. Idea: a warmer orange for the logo.');
 await dialog.getByRole('button',{name:'Sort into items',exact:true}).click();
 assert.equal(await dialog.getByLabel('Kind for item 1').inputValue(),'task');
 assert.equal(await dialog.getByLabel('Kind for item 2').inputValue(),'event');
 assert.equal(await dialog.getByLabel('Kind for item 3').inputValue(),'note');
 await noOverflow('voice');await shot('voice');
 await dialog.getByRole('button',{name:'Add 3 items',exact:true}).click();await dialog.waitFor({state:'detached'});
 await page.getByText('Added 1 task, 1 event, 1 note').waitFor();
 await page.locator('.inbox-item').filter({hasText:'A warmer orange for the logo'}).waitFor();
 await page.evaluate(fixture);await page.waitForFunction(async()=>{const d=await globalThis.pkmFixture.data.load();return d.tables.bullets.some(n=>/^Buy oat milk/.test(n.text)&&n.taskState==='TODO')&&JSON.stringify(d).includes('Call the dentist');},null,{polling:500,timeout:15000});

 // Email in: guests are told to sign in.
 await page.getByRole('button',{name:'Email in',exact:true}).click();await page.getByText('Sign in to sync to get a private address',{exact:false}).waitFor();
 assert.deepEqual(errors,[],'No page errors');await context.close();
 console.log(mobile?'phone ok':'desktop ok');
}}finally{await browser.close();}
console.log('PKM capture e2e passed');
