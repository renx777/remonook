// Read-only diagnosis of slow full reads on the staging test account (docs/SYNC-V3.md, "Read performance").
// Signs in once in a browser to obtain a token (the page's own sync writes are blocked), then reads the
// whole account with GET /sync/v3 several times, timing every page, and analyses the stored bucket state.
// It sends no writes. Staging only.
//
//   E2E_EMAIL=… E2E_PASSWORD=… node scripts/sync-diagnose.mjs [--reads 3] [--out sync-diagnose.json]
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {timedFullRead,analyseAccount,summarise} from './sync-diagnose-lib.mjs';

const APP='https://staging.remonook.com',API='https://remo-sync-staging.remo-978fb.workers.dev';
const EMAIL=process.env.E2E_EMAIL,PASSWORD=process.env.E2E_PASSWORD;
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i>0?process.argv[i+1]:fallback;};
const READS=Math.max(1,Math.min(10,Number(arg('reads',4))||4)),OUT=arg('out','sync-diagnose.json');
if(!EMAIL||!PASSWORD){console.error('Set E2E_EMAIL and E2E_PASSWORD (the staging test account).');process.exit(2);}

async function token(){
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const ctx=await browser.newContext(),page=await ctx.newPage();let found=null;
  // Read-only: the page may pull, but its sync writes never leave the browser.
  await page.route(url=>url.href.startsWith(API),route=>route.request().method()==='GET'||route.request().method()==='OPTIONS'?route.continue():route.abort());
  page.on('request',r=>{if(!found&&r.url().startsWith(API+'/sync/v3'))found=r.headers().authorization||null;});
  // A cold load occasionally misses 30 s on CI runners: wait 45 s, then reload once.
  await page.goto(APP+'/#app');await page.waitForSelector('[aria-label="Account: not signed in"]',{timeout:45000}).catch(async()=>{await page.reload();await page.waitForSelector('[aria-label="Account: not signed in"]',{timeout:45000});});
  await page.click('[aria-label="Account: not signed in"]');await page.getByText(/Sign in or create account/i).first().click();
  await page.fill('input[type=email]',EMAIL);await page.fill('input[type=password]',PASSWORD);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  for(let i=0;i<600&&!found;i++)await new Promise(r=>setTimeout(r,100));
  if(!found)throw Error('No sync request was seen within 60 s of signing in.');
  return found;
 }finally{await browser.close();}
}

const auth=await token(),get=url=>fetch(url,{headers:{Authorization:auth,Origin:APP}});
const reads=[];
for(let i=0;i<READS;i++){
 // Alternate the default gzip hop and a plain one (compress=0) to compare the object-to-Worker transfer.
 const compress=i%2===0,read=await timedFullRead(API,compress?get:url=>get(url+'&compress=0')),s=summarise(read);reads.push({at:new Date().toISOString(),compress,...s,pageDetail:read.pages});
console.log(`read ${i+1}${compress?' (gzip hop)':' (plain hop)'}: ${(s.totalMs/1000).toFixed(1)} s · ${s.pages} pages · ${(s.bytes/1048576).toFixed(1)} MB · ${s.notes} notes · first byte ${(s.ttfbMs/1000).toFixed(1)} s · download ${(s.downloadMs/1000).toFixed(1)} s · merge ${(s.mergeMs/1000).toFixed(1)} s · project ${(s.projectMs/1000).toFixed(1)} s · slowest page first byte ${s.slowestTtfbMs} ms`);
 for(const p of read.pages)console.log(`   page ${p.first}…${p.after||'end'}: ${p.buckets} buckets, ${(p.bytes/1048576).toFixed(2)} MB, first byte ${p.ttfbMs} ms, download ${p.downloadMs} ms${p.serverTiming?` · ${p.serverTiming}`:''}${p.info?` · ${p.info.replace(/^buckets=\d+;bytes=\d+;more=\d;/,'')}`:''}`);
 if(i===READS-1){
  const a=analyseAccount(read.states);
  console.log(`\nstate: ${a.buckets} buckets · ${(a.bytes/1048576).toFixed(1)} MB · live rows ${a.liveRows} · deleted rows ${a.deletedRows} (kept payload ${(a.deletedPayloadBytes/1048576).toFixed(1)} MB) · texts ${a.texts} (${a.deletedTexts} of deleted rows) · up to ${a.maxClients} client ids in one bucket`);
  for(const b of a.largest)console.log(`   ${b.id}: ${(b.bytes/1024).toFixed(0)} KB · live ${b.live} · deleted ${b.deleted} · deleted payload ${(b.deletedPayload/1024).toFixed(0)} KB · texts ${b.texts} · clients ${b.clients}`);
  writeFileSync(OUT,JSON.stringify({reads,state:a},null,1));
 }
}
console.log(`\nWrote ${OUT}.`);
