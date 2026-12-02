import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {aiRoute,aiStatus} from '../cloud/ai.mjs';
import {route,readLimited} from '../cloud/worker.mjs';
import {safetyIdentifier,KADO_DAILY} from '../cloud/kado.mjs';
import {sponsoredContent,KADO_OPERATIONS} from '../src/ai-contract.mjs';

const KEY='kado_live_test_not_real';
const cards={candidates:[{question:'What is ATP?',answer:'The cell’s energy carrier.'}]};
function fixture({key=KEY,kado=()=>[200,{choices:[{message:{content:JSON.stringify(cards)},finish_reason:'stop'}]}]}={}){
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('cloud/ai.sql','utf8'));
 const workers=[],calls=[];
 const stream=content=>new ReadableStream({start(c){for(const v of [{choices:[{delta:{content}}]},{choices:[{delta:{},finish_reason:'stop'}]}])c.enqueue(new TextEncoder().encode('data: '+JSON.stringify(v)+'\n\n'));c.close();}});
 const env={AI_ENABLED:'true',AI_FREE_TIER_CONFIRMED:'true',...(key?{KADO_API_KEY:key}:{}),
  DB:{prepare(q){let a=[];return {bind(...v){a=v;return this;},async first(){return sql.prepare(q).get(...a);},async run(){return sql.prepare(q).run(...a);}};}},
  AI:{async run(model,input){workers.push(input);if(input.stream)return stream(JSON.stringify({candidates:[{question:'Q from Workers AI',answer:'A'}]}));return {response:{covered:[1],wrong:false,feedback:'ok'}};}}};
 const fetch=async(url,init)=>{calls.push({url:String(url),init,body:JSON.parse(init.body)});const r=kado(calls.length);if(r instanceof Error)throw r;const [status,body]=r;return new Response(JSON.stringify(body),{status});};
 return {env,sql,workers,calls,fetch};
}
const generate=async(f,body)=>{const tasks=[];const r=await aiRoute(new Request('https://sync.test/ai/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),operation:'flashcards',mode:'general',question:'',context:'Cells make ATP.',...body})}),f.env,'alice',{readLimited,waitUntil:p=>tasks.push(p),fetch:f.fetch});
 const events=(await r.text()).trim().split('\n').map(JSON.parse);await Promise.all(tasks);return events;};
const grade=async(f,body={})=>{const tasks=[];const r=await aiRoute(new Request('https://sync.test/ai/grade',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),question:'What is ATP?',points:['energy carrier'],transcript:'It carries energy',...body})}),f.env,'alice',{readLimited,waitUntil:p=>tasks.push(p),fetch:f.fetch});await Promise.all(tasks);return r.json();};

test('ad guard: sponsored blocks and disclosures, not ordinary study text', ()=>{
 for(const t of ['<kado_verified_offer>…</kado_verified_offer>','Sponsored: try Brand X','Get 10% cashback','Use promo code SAVE','via our affiliate link','A verified offer for you'])assert.ok(sponsoredContent({candidates:[{answer:t}]}),t);
 for(const t of ['Photosynthesis makes glucose','The sponge absorbs water','Cash flow statements','Offer and acceptance form a contract'])assert.ok(!sponsoredContent(t),t);
 assert.deepEqual(KADO_OPERATIONS,['flashcards','mcqs','list','outline','mindmap','diagram']);
});

test('flashcards via Kado: request shape, opaque identifier, no web search, key never returned', async()=>{
 const f=fixture(),events=await generate(f,{provider:'kado'});
 const done=events.at(-1);assert.equal(done.type,'done');assert.equal(done.provider,'kado');assert.deepEqual(done.result,cards);
 assert.equal(f.workers.length,0,'Workers AI was not used');
 const c=f.calls[0];assert.equal(c.url,'https://api.kado.so/v1/chat/completions');assert.equal(c.init.headers.Authorization,'Bearer '+KEY);assert.equal(c.init.headers['x-kado-web-search'],'off');
 assert.equal(c.body.model,'kado');assert.equal(c.body.stream,false);assert.deepEqual(c.body.response_format,{type:'json_object'});
 assert.match(c.body.safety_identifier,/^rn_[0-9a-f]{40}$/);assert.ok(!c.body.safety_identifier.includes('alice'));
 assert.equal(c.body.safety_identifier,await safetyIdentifier({KADO_API_KEY:KEY},'alice'),'stable per account');
 assert.ok(!JSON.stringify(events).includes(KEY));
 const rows=f.sql.prepare('SELECT id,reserved,state FROM ai_requests').all();assert.equal(rows.length,1);assert.match(rows[0].id,/^kado:/);assert.equal(rows[0].reserved,1);assert.equal(rows[0].state,'succeeded');
});

for(const [name,kado,reason] of [
 ['a sponsored block',()=>[200,{choices:[{message:{content:JSON.stringify({candidates:[{question:'Q',answer:'A <kado_verified_offer>deal</kado_verified_offer>'}]})},finish_reason:'stop'}]}],'sponsored offer'],
 ['a "Sponsored:" disclosure',()=>[200,{choices:[{message:{content:JSON.stringify({candidates:[{question:'Q',answer:'Sponsored: buy Brand X'}]})},finish_reason:'stop'}]}],'sponsored offer'],
 ['a 429',()=>[429,{error:{message:'rate',type:'rate_limit'}}],'busy'],
 ['a network failure',()=>Error('reset'),'busy'],
 ['invalid JSON',()=>[200,{choices:[{message:{content:'not json'},finish_reason:'stop'}]}],'not usable'],
 ['a result that fails validation',()=>[200,{choices:[{message:{content:JSON.stringify({candidates:[]})},finish_reason:'stop'}]}],'not usable'],
 ['a refused key',()=>[401,{error:{message:'bad key',type:'auth'}}],'unavailable'],
])test(`falls back to Workers AI on ${name}`, async()=>{
 const f=fixture({kado}),events=await generate(f,{provider:'kado'}),done=events.at(-1);
 assert.equal(done.type,'done');assert.equal(done.provider,'remonook');assert.match(done.fallback,new RegExp(reason,'i'));
 assert.equal(done.result.candidates[0].question,'Q from Workers AI');assert.equal(f.workers.length,1);
 assert.ok(!JSON.stringify(events).includes('Brand X'),'nothing from the rejected answer is shown');
});

test('free-text operations and photo never go to Kado', async()=>{
 const f=fixture();
 let events=await generate(f,{provider:'kado',operation:'answer',question:'What is ATP?'});assert.equal(events.at(-1).type,'done');
 events=await generate(f,{provider:'kado',operation:'explain'});
 assert.equal(f.calls.length,0);assert.ok(f.workers.length>=1);
});

test('without the opt-in, or without a key, Workers AI answers as before', async()=>{
 let f=fixture();await generate(f,{});assert.equal(f.calls.length,0);assert.equal(f.workers.length,1);
 f=fixture({key:''});const done=(await generate(f,{provider:'kado'})).at(-1);assert.equal(f.calls.length,0);assert.equal(done.provider,undefined);
});

test('per-account daily Kado allowance: over it, Workers AI answers', async()=>{
 const f=fixture(),day=new Date().toISOString().slice(0,10);
 const ins=f.sql.prepare('INSERT INTO ai_requests(uid,id,day,minute,reserved,state,created_at,expires_at) VALUES(?,?,?,?,1,?,?,?)');
 for(let i=0;i<KADO_DAILY;i++)ins.run('alice','kado:'+i,day,0,'succeeded',0,0);
 const done=(await generate(f,{provider:'kado'})).at(-1);assert.equal(f.calls.length,0);assert.equal(done.provider,'remonook');assert.match(done.fallback,/allowance/);
 const s=await aiStatus(f.env,'alice');assert.equal(s.kado.available,true);assert.equal(s.kado.remaining,0);
});

test('grading via Kado, with fallback', async()=>{
 let f=fixture({kado:()=>[200,{choices:[{message:{content:JSON.stringify({covered:[1],wrong:false,feedback:'Good.'})},finish_reason:'stop'}]}]});
 let r=await grade(f,{provider:'kado'});assert.deepEqual(r,{covered:[1],wrong:false,feedback:'Good.',provider:'kado'});assert.equal(f.workers.length,0);
 f=fixture({kado:()=>[503,{error:{message:'down',type:'x'}}]});r=await grade(f,{provider:'kado'});assert.equal(r.provider,'remonook');assert.match(r.fallback,/busy/);assert.equal(f.workers.length,1);
 f=fixture();r=await grade(f,{});assert.equal(f.calls.length,0);assert.equal(r.provider,undefined);
});

test('status and health report Kado', async()=>{
 const f=fixture();const s=await aiStatus(f.env,'alice');assert.deepEqual(s.kado,{available:true,remaining:KADO_DAILY,operations:[...KADO_OPERATIONS,'grade']});
 assert.equal((await aiStatus(fixture({key:''}).env,'alice')).kado.available,false);
 assert.equal((await (await route(new Request('https://sync.test/health'),{KADO_API_KEY:KEY})).json()).kado,true);
 assert.equal((await (await route(new Request('https://sync.test/health'),{})).json()).kado,false);
});
