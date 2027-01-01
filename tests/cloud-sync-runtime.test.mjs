import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {route} from '../cloud/worker.mjs';
import {syncSpaces} from './helpers/sync-space.mjs';
import {empty,save,load,getAssets,setStorageAccount,cloudCheckpoint,syncMetadata} from './.build/data.mjs';
import 'fake-indexeddb/auto';
import {bullet} from '../src/domain.mjs';
import {cloudDocument,contentKey} from '../src/cloud-model.mjs';
import {openShared,sharedState,project,vector,delta,applyIntent} from '../src/sync-crdt.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
await build({entryPoints:['src/useCloudSync.ts'],bundle:true,packages:'external',outfile:'tests/.build/sync-hook.mjs',format:'esm',platform:'node',plugins:[{name:'test-auth-only',setup(b){
 b.onResolve({filter:/^\.\/data$/},()=>({path:pathToFileURL(resolve('tests/.build/data.mjs')).href,external:true}));
 b.onResolve({filter:/^\.\/(CloudAccount|cloud-config)$/},a=>({path:a.path,namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='./CloudAccount'?`export const authenticatedUid=()=> 'alice';`:`export const CLOUD_API='https://sync.test';export const APP_ENV='test';`}));
}}]});
const {useCloudSync}=await import('./.build/sync-hook.mjs');
const copy=structuredClone,pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<250;i++){if(check())return;await act(()=>pause(20));}assert.fail('Timed out waiting for sync');}
async function fixture(){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://remonook.com',pretendToBeVisual:true});
 for(const k of ['window','document','navigator'])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;let online=true,quotaFull=false,beforeToken=null;Object.defineProperty(navigator,'onLine',{get:()=>online,configurable:true});
 setStorageAccount('v2-runtime-'+crypto.randomUUID());
 const base=empty();base.tables.bullets=[bullet('a',{text:'Learn SQL.'}),bullet('b',{text:'Other',position:1})];
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync('cloud/schema.sql','utf8'));
 const env={DB:{prepare(sql){let args=[];return{bind(...a){args=a;return this;},async first(){return sqlite.prepare(sql).get(...args)||null;},async all(){return {results:sqlite.prepare(sql).all(...args)};},run(){const r=sqlite.prepare(sql).run(...args);return{success:true,meta:{changes:r.changes}};}};},async batch(statements){sqlite.exec('BEGIN');try{const out=[];for(const s of statements)out.push(s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}}};
 const send=(method,path,body,headers={})=>route(new Request('https://sync.test'+path,{method,headers:new Headers(Object.keys(headers).length?headers:{Authorization:'Bearer alice'}),...(body?{body:body instanceof Blob?body:JSON.stringify(body)}:{})}),env,async()=> 'alice');
 await send('PUT','/workspace',{baseRevision:0,doc:cloudDocument(base),assets:[]});
 let local=await save(null,base,'initial');await cloudCheckpoint({revision:1,key:JSON.stringify(cloudDocument(base))});
 let files=new Map(),uploads=0;env.FILES={async put(key,bytes){},async get(key){return null;}};env.SYNC_SPACE=syncSpaces(env);
 const originalFetch=globalThis.fetch;let intercept=null,posts=0,fetches=0;
 globalThis.fetch=async(url,init={})=>{
  if(quotaFull&&init.method==='PUT'&&new URL(url).pathname.startsWith('/assets/'))return Response.json({error:'Attachment storage is full (20 MiB), or combined storage exceeds 100 MiB.',code:'ATTACHMENT_QUOTA_FULL'},{status:413});
  fetches++;if(init.method==='POST')posts++;if(init.method==='PUT'&&new URL(url).pathname.startsWith('/assets/'))uploads++;
  try{const perform=()=>send(init.method||'GET',new URL(url).pathname,typeof init.body==='string'?JSON.parse(init.body):init.body,Object.fromEntries(new Headers(init.headers)));
   if(intercept){const f=intercept;intercept=null;return await f(perform,init);}
   return await perform();
  }catch(e){if(!e.status)throw e;return Response.json({error:e.message,code:e.code},{status:e.status});}
 };
 let result,root,canApply=true,renders=0;const notices=[];
 function Harness(){renders++;result=useCloudSync({onNotice:message=>notices.push(message),user:{uid:'alice',getIdToken:async()=>{const callback=beforeToken;beforeToken=null;callback?.();return 'token';}},ready:true,revision:local.revision,get:()=>({doc:local,assets:files}),flush:async()=>{},canApply:()=>canApply,apply:async(doc,assets,sync)=>{local=await save(local,{...doc,web:{...doc.web,deviceId:local.web.deviceId}},'cloud download',assets,true,[],sync?.state);files=assets;}});return null;}
 const mount=async()=>{root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(Harness)));};await mount();
 return {base,sqlite,send,notices,get renders(){return renders;},get doc(){return local;},get result(){return result;},get posts(){return posts;},get fetches(){return fetches;},get uploads(){return uploads;},get files(){return files;},set quotaFull(value){quotaFull=value;},set beforeToken(callback){beforeToken=callback;},async deleteAttachment(){const d=copy(local);d.tables.media=[];files=new Map();await act(async()=>{local=await save(local,d,'delete attachment',undefined,false,['media/x.bin']);root.render(React.createElement(Harness));});},async cacheFile(){files=new Map([...files,['emoji/recovered.webp',new Blob(['recovered'],{type:'image/webp'})]]);await act(async()=>{local=await save(local,local,'recovered file',files);root.render(React.createElement(Harness));});},async attach(){const d=copy(local);d.tables.media.push({id:'file',bulletId:'a',fileName:'x.bin',mimeType:'application/octet-stream',sourceUrl:'',credit:'',licenseUrl:''});files=new Map([['media/x.bin',new Blob(['attachment'],{type:'application/octet-stream'})]]);await act(async()=>{local=await save(local,d,'attachment',files);root.render(React.createElement(Harness));});},set intercept(f){intercept=f;},set online(value){online=value;},set canApply(value){canApply=value;},async sync(){await act(async()=>result.sync());},async edit(fn){const d=copy(local);fn(d);await act(async()=>{local=await save(local,d,'edit');root.render(React.createElement(Harness));});},async reload(){await act(async()=>root.unmount());local=await load();await mount();},async close(){await act(async()=>root.unmount());globalThis.fetch=originalFetch;setStorageAccount(null);sqlite.close();dom.window.close();}};
}
async function serverStates(f){let states=new Map(),since=0,after='',target='';for(;;){const r=await(await f.send('GET',`/sync/v3?since=${since}&after=${after}&target=${target}`)).json();states=mergeUpdates(states,r.updates);if(!r.more)return states;after=r.after||'';target=r.target||'';if(!r.after)since=r.revision;}}
async function serverValue(f){return projectBuckets(await serverStates(f));}
async function remoteEdit(f,fn){const states=await serverStates(f),before=projectBuckets(states).doc,next=copy(before);fn(next);return {operationId:crypto.randomUUID(),updates:applyDocument(states,before,next,{clientID:987654}).updates,since:0};}

test('an older app\'s snapshot write cannot overwrite an account that moved to v3',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>d.tables.bullets[0].text='Learn SQL phone.');await f.sync();await until(()=>f.result.status==='Synced');
  const remote=copy(f.base);remote.tables.bullets[0].text='Old snapshot';
  const r=await f.send('PUT','/workspace',{baseRevision:1,doc:cloudDocument(remote),assets:[]}).catch(e=>e);
  assert.ok(r instanceof Error||!r.ok,'the snapshot write is refused');
  await f.sync();assert.equal(f.doc.tables.bullets[0].text,'Learn SQL phone.');assert.equal((await serverValue(f)).doc.tables.bullets[0].text,'Learn SQL phone.');
 }finally{await f.close();}
});

test('lost response retries the same persisted batch while later edits remain queued',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>d.tables.bullets[0].text='First phone edit');
  f.intercept=async perform=>{await perform();throw TypeError('Connection lost after commit');};await f.sync();
  const first=await syncMetadata();assert.ok(first.inflight);const id=first.inflight.operationId;
  await f.edit(d=>d.tables.bullets[1].text='Second phone edit');await f.reload();assert.equal((await syncMetadata()).inflight.operationId,id);
  await f.sync();await until(()=>f.result.status==='Synced');
  const meta=await syncMetadata();assert.equal(meta.pending.length,0);assert.equal(meta.inflight,null);assert.equal(f.doc.tables.bullets[1].text,'Second phone edit');
  assert.equal((await serverValue(f)).doc.tables.bullets[0].text,'First phone edit','the retried batch committed once');
 }finally{await f.close();}
});

test('offline edits survive a browser reload and upload automatically on reconnect',async()=>{
 const f=await fixture();try{
  await f.sync();f.online=false;await f.edit(d=>d.tables.bullets[0].text='Saved offline');const count=f.fetches;await f.sync();assert.equal(f.fetches,count);assert.equal(f.result.error,'');
  await f.reload();assert.equal(f.doc.tables.bullets[0].text,'Saved offline');assert.ok((await syncMetadata()).pending.length);
  f.online=true;await act(async()=>window.dispatchEvent(new window.Event('online')));await until(()=>f.result.status==='Synced');
  assert.equal((await serverValue(f)).doc.tables.bullets[0].text,'Saved offline');
 }finally{await f.close();}
});

test('same-node concurrent rich-text changes converge without a conflict decision',async()=>{
 const f=await fixture();try{
  await f.sync();const remote=await remoteEdit(f,d=>d.tables.bullets[0].text='Learn SQL laptop.');
  await f.edit(d=>d.tables.bullets[0].text='Learn SQL phone.');await f.send('POST','/sync/v3',remote);await f.sync();
  assert.equal(f.result.conflict,false);assert.equal(f.result.error,'');assert.equal(f.result.status,'Synced');
  assert.match(f.doc.tables.bullets[0].text,/laptop/);assert.match(f.doc.tables.bullets[0].text,/phone/);
 }finally{await f.close();}
});

test('edits during a network request cannot be acknowledged or discarded with an earlier batch',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>d.tables.bullets[0].text='Before request');
  f.intercept=async perform=>{await f.edit(d=>d.tables.bullets[1].text='During request');return perform();};await f.sync();await until(()=>f.result.status==='Synced');
  assert.equal(f.doc.tables.bullets[0].text,'Before request');assert.equal(f.doc.tables.bullets[1].text,'During request');assert.equal((await syncMetadata()).pending.length,0);
 }finally{await f.close();}
});

test('composition defers visual updates while text operations continue syncing, then adopts both edits',async()=>{
 const f=await fixture();try{
  await f.sync();f.canApply=false;const remote=await remoteEdit(f,d=>d.tables.bullets[0].text='Learn SQL laptop.');await f.send('POST','/sync/v3',remote);
  await f.sync();assert.match(f.result.status,/pending/);assert.equal(f.result.error,'');
  await f.edit(d=>d.tables.bullets[0].text='Learn SQL phone.');await f.sync();assert.match(f.result.status,/pending/);
  f.canApply=true;await f.sync();assert.equal(f.result.status,'Synced');assert.match(f.doc.tables.bullets[0].text,/laptop/);assert.match(f.doc.tables.bullets[0].text,/phone/);
 }finally{await f.close();}
});

test('quota failures retain a durable pending batch and never falsely report Synced',async()=>{
 const f=await fixture();try{await f.sync();await f.edit(d=>d.tables.bullets[0].text='Pending');f.intercept=async()=>Response.json({error:'Workspace limit reached'},{status:413});await f.sync();assert.match(f.result.status,/pending/);assert.match(f.result.error,/limit/);assert.ok((await syncMetadata()).pending.length);}finally{await f.close();}
});


test('an acknowledged attachment is uploaded once rather than on every later text edit',async()=>{
 const f=await fixture();try{await f.sync();await f.attach();await f.sync();assert.equal(f.result.status,'Synced',JSON.stringify({error:f.result.error,uploads:f.uploads}));assert.equal(f.uploads,1);await f.edit(d=>d.tables.bullets[0].text='Edited after attachment');await f.sync();assert.equal(f.result.status,'Synced');assert.equal(f.uploads,1);}finally{await f.close();}
});


test('a cloud response cannot discard an emoji file restored after the outgoing manifest was staged',async()=>{
 const f=await fixture();try{
  await f.sync();const remote=await remoteEdit(f,d=>{d.tables.bullets[0].text='Remote edit';});await f.send('POST','/sync/v3',remote);
  f.intercept=async perform=>{const response=await perform();await f.cacheFile();return response;};
  await f.sync();assert.ok(f.files.has('emoji/recovered.webp'),'A late local asset must survive cloud adoption');
  await f.sync();assert.ok(f.files.has('emoji/recovered.webp'));assert.equal(f.uploads,1);
  assert.ok((await serverValue(f)).assets.some(a=>a.path==='emoji/recovered.webp'));
 }finally{await f.close();}
});

test('sync status transitions do not rerender the workspace that owns the hook',async()=>{
 const f=await fixture();try{const before=f.renders;await f.sync();assert.equal(f.result.status,'Synced');assert.equal(f.renders,before);await f.sync();assert.equal(f.renders,before);}finally{await f.close();}
});

test('a refused batch names the reason, stays pending across reloads and syncs once accepted',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>d.tables.bullets[0].text='Phone edit must survive.');
  f.intercept=async()=>Response.json({error:'Invalid shared document: bullets record: Invalid calendar date',code:'SYNC_VALIDATION_FAILED'},{status:400});
  await f.sync();assert.match(f.result.status,/pending/);assert.match(f.result.error,/Invalid calendar date/);assert.ok((await syncMetadata()).pending.length);
  await f.reload();await f.sync();await until(()=>f.result.status==='Synced');
  assert.equal((await serverValue(f)).doc.tables.bullets.find(n=>n.id==='a').text,'Phone edit must survive.');assert.equal((await syncMetadata()).pending.length,0);
 }finally{await f.close();}
});

test('a batch the server refuses is repaired automatically, keeps a readable original and then syncs',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>{d.tables.bullets[0].text='Keep this text';d.tables.bullets[0].dueDate='2026-02-30';});
  await f.sync();await until(()=>f.result.status==='Synced');
  const server=(await serverValue(f)).doc,n=server.tables.bullets.find(x=>x.id==='a');
  assert.equal(n.text,'Keep this text','the edit itself survives');assert.equal(n.dueDate,'','only the invalid date was reset');
  assert.ok(server.tables.bullets.some(x=>x.text==='Recovered from this device'),'the original is preserved readably');
  assert.equal(f.notices.length,1);assert.equal(f.doc.tables.bullets.find(x=>x.id==='a').dueDate,'','the device adopted the repair');
 }finally{await f.close();}
});

test('network, auth, quota and non-validation 400 errors never quarantine or acknowledge pending edits',async()=>{
 const f=await fixture();try{
  await f.sync();await f.edit(d=>d.tables.bullets[0].text='Still pending');
  for(const status of [400,401,403,413,503]){
   f.intercept=async()=>Response.json({error:'Request failed.'},{status});await f.sync();
   const m=await syncMetadata();assert.ok(m.pending.length);assert.ok(m.inflight);assert.equal(m.recoveries,undefined);assert.match(f.result.status,/pending/);
  }
  assert.equal(f.notices.length,0);
 }finally{await f.close();}
});

test('quota-blocked uploads let later text reach the server, remain pending, and recover after removing the attachment',async()=>{
 const f=await fixture();try{
  await f.sync();f.quotaFull=true;await f.attach();await f.edit(d=>d.tables.bullets[0].text='Text still reaches the other device');await f.sync();
  assert.notEqual(f.result.status,'Synced');assert.match(f.result.error,/storage is full/);assert.equal((await serverValue(f)).doc.tables.bullets[0].text,'Text still reaches the other device');
  const original=JSON.stringify((await syncMetadata()).inflight);assert.ok((await syncMetadata()).pending.length);await f.reload();assert.equal(JSON.stringify((await syncMetadata()).inflight),original);
  await f.deleteAttachment();for(let i=0;i<5;i++)await f.sync();await until(()=>f.result.status==='Synced');assert.equal(f.result.error,'');assert.equal((await syncMetadata()).pending.length,0);assert.equal((await serverValue(f)).assets.length,0);assert.equal((await serverValue(f)).doc.tables.bullets[0].text,'Text still reaches the other device');
 }finally{await f.close();}
});
test('ordinary attachment deletion automatically releases server quota after its removal is acknowledged',async()=>{
 const f=await fixture();try{
  await f.sync();await f.attach();await f.sync();await until(()=>f.result.status==='Synced');assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM assets').get().n,1);
  await f.deleteAttachment();for(let i=0;i<3;i++)await f.sync();await until(()=>f.result.status==='Synced');assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM assets').get().n,0);assert.equal((await serverValue(f)).assets.length,0);
 }finally{await f.close();}
});

test('switching workspace while acquiring a token sends neither the old batch nor its quota recovery to the new account',async()=>{
 const f=await fixture();try{await f.sync();await f.attach();const before=f.fetches;f.beforeToken=()=>setStorageAccount('another-workspace');await f.sync();assert.equal(f.fetches,before);assert.notEqual(f.result.status,'Synced');assert.equal(f.result.error,'');}finally{await f.close();}
});

test('a failure before any request is shown after it repeats, and clears once sync succeeds',async()=>{
 const f=await fixture();try{
  await f.sync();await until(()=>f.result.status==='Synced');
  await f.edit(d=>d.tables.bullets[0].text='Edit while sign-in refresh fails');
  const fail=()=>{const e=Object.assign(Error('refresh failed'),{code:'auth/network-request-failed'});throw e;};
  const before=f.fetches;
  f.beforeToken=fail;await f.sync();
  assert.equal(f.result.status,'Saved on device · sync pending');assert.equal(f.result.error,'','one failure stays quiet');
  f.beforeToken=fail;await f.sync();
  assert.match(f.result.error,/Could not refresh your sign-in \(auth\/network-request-failed\)/);
  assert.equal(f.fetches,before,'nothing reached the server');
  await f.sync();await until(()=>f.result.status==='Synced');assert.equal(f.result.error,'');
 }finally{await f.close();}
});
