import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';
await build({stdin:{contents:"export{aiRequest}from './src/ai-client';",loader:'ts',resolveDir:process.cwd()},bundle:true,packages:'external',platform:'node',format:'esm',outfile:'tests/.build/ai-client.mjs',plugins:[{name:'identity',setup(b){b.onResolve({filter:/^\.\/(CloudAccount|cloud-config)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='./CloudAccount'?"export const authenticatedUid=()=>globalThis.aiUid;":"export const CLOUD_API='https://ai.test';"}));}}]});
const {aiRequest}=await import('./.build/ai-client.mjs'),original=globalThis.fetch,user={uid:'a',getIdToken:async()=> 'token'};globalThis.aiUid='a';
test('client discards account-switched responses and never accepts an unfinished stream',async()=>{try{
 let release;globalThis.fetch=()=>new Promise(r=>release=r);const task=aiRequest(user,'status',null,new AbortController().signal);while(!release)await new Promise(r=>setTimeout(r,1));globalThis.aiUid='b';release(Response.json({remaining:10}));await assert.rejects(task,e=>e.name==='AbortError');globalThis.aiUid='a';
 globalThis.fetch=async()=>new Response('{"type":"text","text":"partial"}\n',{headers:{'Content-Type':'application/x-ndjson'}});await assert.rejects(aiRequest(user,'generate',{},new AbortController().signal),/interrupted/);
 globalThis.fetch=async()=>Response.json({error:'Daily allowance used.'},{status:429});await assert.rejects(aiRequest(user,'generate',{},new AbortController().signal),/Daily allowance/);
}finally{globalThis.fetch=original;globalThis.aiUid='a';}});
test('a busy Gemini request falls back exactly once and credits RemoNook', async () => {
 const before=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>k.endsWith('remo-ai-provider')?'gemini':k.endsWith('remo-movie-key-gemini')?'fixture':null};
 const calls=[], events=[];
 try {
   globalThis.fetch=async (url,opts)=>{
     calls.push(url);
     assert.ok(calls.length<=2);
     if(calls.length===1)return Response.json({error:{status:'RESOURCE_EXHAUSTED'}},{status:429});
     assert.ok(!opts.headers['x-goog-api-key']);
     return Response.json({result:{text:'ok'}});
   };
   await aiRequest(user,'generate',{operation:'answer',mode:'general',question:'Explain',context:'Example'},new AbortController().signal,e=>events.push(e));
   assert.equal(calls.length,2);
   assert.match(calls[0],/^https:\/\/generativelanguage\.googleapis\.com/);
   assert.equal(calls[1],'https://ai.test/ai/generate');
   assert.ok(events.at(-1).fallback);
 }finally{globalThis.fetch=original;globalThis.localStorage=before;}
});
