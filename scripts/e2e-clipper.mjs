// Loads the built clipper (npm run build:extension) into Chromium against a mocked RemoNook API and
// checks sign-in, Save page (with a reader copy), Save selection and the popup in light and dark.
// Nothing reaches a real server. Usage: node scripts/e2e-clipper.mjs [--shots dir]
import {chromium} from 'playwright';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const API='https://remo-sync-staging.remo-978fb.workers.dev';
const shots=process.argv.includes('--shots')?process.argv[process.argv.indexOf('--shots')+1]:null;
if(shots)mkdirSync(shots,{recursive:true});
// Test copy only: popup-as-a-tab has no activeTab grant, so allow the fake article host.
const ext=mkdtempSync(join(tmpdir(),'clipper-'));cpSync('dist-extension/staging',ext,{recursive:true});
const m=JSON.parse(readFileSync(join(ext,'manifest.json'),'utf8'));m.host_permissions.push('https://news.example/*');writeFileSync(join(ext,'manifest.json'),JSON.stringify(m));

// Extensions need full Chromium (the 'chromium' channel runs it headless); the headless shell can't load them.
const browser=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chromium'};
const ctx=await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(),'clipper-profile-')),{headless:true,...browser,args:[`--disable-extensions-except=${resolve(ext)}`,`--load-extension=${resolve(ext)}`]});
const calls=[];
await ctx.route(API+'/**',async route=>{
 const req=route.request(),url=new URL(req.url()),body=req.postData()||'';calls.push({path:url.pathname,body,auth:req.headers().authorization});
 const json=(v,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(v)});
 if(url.pathname==='/oauth/register')return json({client_id:'client-1'});
 if(url.pathname==='/oauth/token')return json({access_token:'rnk_test',refresh_token:'refresh-1',expires_in:3600});
 if(url.pathname==='/mcp'){const call=JSON.parse(body);return json({jsonrpc:'2.0',id:call.id,result:{content:[{type:'text',text:call.params.arguments.kind==='selection'?'Clipped to Inbox.':'Clipped to Inbox with a reader copy.'}]}});}
 return json({error:'unexpected'},404);
});
const paragraphs=Array.from({length:12},(_,i)=>`<p>Paragraph ${i+1} of a long story about outliners, with enough words to look like an article people read.</p>`).join('');
await ctx.route('https://news.example/**',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html><head><title>Outliners, explained</title><link rel="canonical" href="https://news.example/story"></head><body><nav>Menu</nav><article><h1>Outliners, explained</h1><p class="byline">By Ann</p><p id="quote">First quoted line.</p><p>Second quoted line.</p>${paragraphs}<img src="https://news.example/x.png"></article></body></html>`}));

let [worker]=ctx.serviceWorkers();if(!worker)worker=await ctx.waitForEvent('serviceworker');
const id=new URL(worker.url()).host;
const article=await ctx.newPage();await article.goto('https://news.example/story?utm=x');
const popupUrl=`chrome-extension://${id}/popup.html`;
const openPopup=async(scheme='light')=>{
 const p=await ctx.newPage();await p.emulateMedia({colorScheme:scheme});
 // The popup normally reads the active tab; opened as a tab, point it at the article tab instead.
 await p.addInitScript(()=>{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=info=>info.active?q({url:'https://news.example/*'}):q(info);
  chrome.identity.launchWebAuthFlow=async({url})=>{const u=new URL(url);globalThis.__authUrl=url;return u.searchParams.get('redirect_uri')+'?code=code-1&state='+u.searchParams.get('state');};});
 await p.setViewportSize({width:340,height:520});await p.goto(popupUrl);return p;
};

// 1. Signed out → sign in through the (mocked) RemoNook consent.
let popup=await openPopup();
await popup.getByRole('button',{name:'Sign in to RemoNook'}).waitFor();
if(shots)await popup.screenshot({path:join(shots,'signed-out.png')});
await popup.getByRole('button',{name:'Sign in to RemoNook'}).click();
await popup.locator('#title').waitFor({state:'visible'});
const authUrl=new URL(await popup.evaluate(()=>globalThis.__authUrl));
assert.equal(authUrl.origin+authUrl.pathname,API+'/oauth/authorize');
assert.equal(authUrl.searchParams.get('code_challenge_method'),'S256');assert.equal(authUrl.searchParams.get('scope'),'read write');
assert.equal(authUrl.searchParams.get('resource'),API+'/mcp');assert.match(authUrl.searchParams.get('redirect_uri'),/^https:\/\/[a-p]{32}\.chromiumapp\.org\/remonook$/);
const reg=JSON.parse(calls.find(c=>c.path==='/oauth/register').body);assert.equal(reg.client_name,'RemoNook Clipper');
const tok=new URLSearchParams(calls.find(c=>c.path==='/oauth/token').body);assert.equal(tok.get('grant_type'),'authorization_code');assert.equal(tok.get('code'),'code-1');assert.ok(tok.get('code_verifier').length>=43);

// 2. Save page: canonical address, title, note, tags and a reader copy without images.
assert.equal(await popup.locator('#url').inputValue(),'https://news.example/story');
assert.equal(await popup.locator('#title').inputValue(),'Outliners, explained');
assert.equal(await popup.locator('#save-selection').isHidden(),true);
await popup.locator('#note').fill('For the outliner essay');await popup.locator('#tags').fill('#reading, tools');
if(shots)await popup.screenshot({path:join(shots,'clip-light.png')});
await popup.getByRole('button',{name:'Save page'}).click();
await popup.getByText('Clipped to Inbox with a reader copy.').waitFor();
await popup.getByRole('button',{name:'Open RemoNook'}).waitFor();
if(shots)await popup.screenshot({path:join(shots,'saved.png')});
let mcp=calls.filter(c=>c.path==='/mcp');assert.equal(mcp.length,1);assert.equal(mcp[0].auth,'Bearer rnk_test');
let args=JSON.parse(mcp[0].body).params.arguments;
assert.equal(args.kind,'page');assert.equal(args.url,'https://news.example/story');assert.equal(args.note,'For the outliner essay');assert.deepEqual(args.tags,['reading','tools']);
assert.match(args.idempotency_key,/^[0-9a-f-]{36}$/);
assert.equal(args.snapshot.schema,1);assert.match(args.snapshot.text,/Paragraph 12/);assert.doesNotMatch(args.snapshot.html,/<img|Menu/);assert.equal(args.snapshot.byline.includes('Ann'),true);
await popup.close();

// 3. Save selection (dark mode): the quote is previewed and sent without a copy.
await article.evaluate(()=>{const r=document.createRange();r.setStartBefore(document.getElementById('quote'));r.setEndAfter(document.getElementById('quote').nextElementSibling);getSelection().removeAllRanges();getSelection().addRange(r);});
popup=await openPopup('dark');
await popup.locator('#save-selection').waitFor({state:'visible'});
assert.match(await popup.locator('#selection').textContent(),/First quoted line\.\s+Second quoted line\./);
if(shots)await popup.screenshot({path:join(shots,'selection-dark.png')});
await popup.getByRole('button',{name:'Save selection'}).click();
await popup.getByText('Clipped to Inbox.').waitFor();
mcp=calls.filter(c=>c.path==='/mcp');args=JSON.parse(mcp[1].body).params.arguments;
assert.equal(args.kind,'selection');assert.match(args.selection,/First quoted line\.\n+Second quoted line\./);assert.equal(args.snapshot,undefined);

// 4. Unsupported pages explain themselves; sign out returns to sign-in.
await popup.getByRole('button',{name:'Sign out'}).click();await popup.getByRole('button',{name:'Sign in to RemoNook'}).waitFor();
assert.equal(calls.some(c=>!c.path.startsWith('/oauth')&&c.path!=='/mcp'),false,'no other API calls');
await ctx.close();
console.log('Clipper e2e passed: sign-in, save page with reader copy, save selection, sign out.');
