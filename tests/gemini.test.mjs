import test from 'node:test';
import assert from 'node:assert/strict';
import {geminiText,geminiAssist,geminiGrade,geminiPhoto,geminiYoutube,testGeminiKey,toGemini,insertVideoSummary,GEMINI_MODELS,GeminiError} from '../src/gemini.mjs';
import {aiMessages} from '../src/ai-contract.mjs';
import {aiPrompt} from '../cloud/ai.mjs';
import {parseMarkdown,itemsToBullets} from '../src/ai-markdown.mjs';
import {bullet} from '../src/domain.mjs';
import {withNodes} from '../src/workspace-nodes.mjs';
import {empty} from './.build/data.mjs';

const KEY='AIza-test-not-real';
const reply=(text,extra={})=>[200,{candidates:[{content:{parts:[{text}]},finishReason:'STOP'}],...extra}];
function fake(...answers){const calls=[];const fetcher=async(url,init={})=>{calls.push({url:String(url),init,body:init.body?JSON.parse(init.body):null});const a=answers[Math.min(calls.length-1,answers.length-1)];const [status,body]=typeof a==='function'?a():a;return new Response(JSON.stringify(body),{status});};return {calls,fetcher};}

test('request shape: model URL, key header only, system instruction, JSON output', async()=>{
 const f=fake(reply('{"candidates":[{"question":"Q","answer":"A"}]}'));
 const r=await geminiAssist(KEY,{operation:'flashcards',mode:'general',question:'',context:'Cells make ATP.'},{fetcher:f.fetcher});
 assert.deepEqual(r,{candidates:[{question:'Q',answer:'A'}]});
 const c=f.calls[0];assert.equal(c.url,`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODELS[0]}:generateContent`);
 assert.equal(c.init.headers['x-goog-api-key'],KEY);assert.ok(!c.url.includes(KEY),'key never in the URL');
 assert.match(c.body.systemInstruction.parts[0].text,/You assist learning in RemoNook/);assert.equal(c.body.contents[0].role,'user');
 assert.equal(c.body.generationConfig.responseMimeType,'application/json');
});

test('the same prompt as RemoNook AI', ()=>{
 const input={operation:'outline',mode:'general',question:'Photosynthesis',context:'Light reactions'};
 assert.deepEqual(aiPrompt(input).messages,aiMessages(input).messages);
 const g=toGemini(aiMessages(input).messages);assert.equal(g.contents.length,1);assert.ok(g.systemInstruction);
});

test('free text answers are plain text; results are validated', async()=>{
 let f=fake(reply('ATP carries energy.'));
 assert.deepEqual(await geminiAssist(KEY,{operation:'answer',mode:'general',question:'What is ATP?',context:''},{fetcher:f.fetcher}),{text:'ATP carries energy.',supported:true,citations:[]});
 assert.equal(f.calls[0].body.generationConfig.responseMimeType,undefined);
 f=fake(reply('{"candidates":[]}'));await assert.rejects(geminiAssist(KEY,{operation:'flashcards',mode:'general',question:'',context:'x'},{fetcher:f.fetcher}),/study cards/);
 f=fake(reply('not json'));await assert.rejects(geminiAssist(KEY,{operation:'list',mode:'general',question:'q',context:'x'},{fetcher:f.fetcher}),e=>e instanceof GeminiError&&e.code==='invalid');
});

test('errors: bad key, quota, busy, blocked, cut short; next model when one is unavailable', async()=>{
 const run=(...a)=>geminiText(KEY,{contents:[]},{fetcher:fake(...a).fetcher});
 await assert.rejects(run([400,{error:{message:'API key not valid. Please pass a valid API key.',status:'INVALID_ARGUMENT'}}]),e=>e.code==='key'&&/rejected your API key/.test(e.message));
 await assert.rejects(run([429,{error:{message:'Quota exceeded',status:'RESOURCE_EXHAUSTED'}}]),e=>e.code==='quota');
 await assert.rejects(run([503,{error:{message:'overloaded'}}]),e=>e.code==='busy');
 await assert.rejects(run([200,{promptFeedback:{blockReason:'SAFETY'}}]),e=>e.code==='blocked');
 await assert.rejects(run([200,{candidates:[{content:{parts:[{text:'partial'}]},finishReason:'MAX_TOKENS'}]}]),/cut short/);
 const f=fake([404,{error:{message:'model not found',status:'NOT_FOUND'}}],reply('ok'));
 assert.equal(await geminiText(KEY,{contents:[]},{fetcher:f.fetcher}),'ok');assert.match(f.calls[1].url,new RegExp(GEMINI_MODELS[1]));
 await assert.rejects(geminiText('',{contents:[]}),e=>e.code==='key');
});

test('grading, photos and YouTube use the right parts', async()=>{
 let f=fake(reply('{"covered":[1],"wrong":false,"feedback":"Good."}'));
 assert.deepEqual(await geminiGrade(KEY,{question:'Q',points:['p1'],transcript:'p1'},{fetcher:f.fetcher}),{covered:[1],wrong:false,feedback:'Good.'});
 f=fake(reply('{"title":"Notes","outline":"Cells\\n  Mitochondria"}'));
 const photo=await geminiPhoto(KEY,'notes','image/jpeg','AAAA',{fetcher:f.fetcher});assert.equal(photo.title,'Notes');
 assert.deepEqual(f.calls[0].body.contents[0].parts[1],{inlineData:{mimeType:'image/jpeg',data:'AAAA'}});
 f=fake(reply('```markdown\nA short talk.\n- 0:00 Intro\n  - Why it matters\n```'));
 const md=await geminiYoutube(KEY,'https://www.youtube.com/watch?v=jNQXAC9IVRw',{title:'Me at the zoo',fetcher:f.fetcher});
 assert.equal(md,'A short talk.\n- 0:00 Intro\n  - Why it matters');assert.deepEqual(f.calls[0].body.contents[0].parts[0],{fileData:{fileUri:'https://www.youtube.com/watch?v=jNQXAC9IVRw'}});
});

test('video summary goes under the note as bullets, without links', ()=>{
 let n=0;const d=withNodes(empty(),[bullet('v',{text:'A talk'}),bullet('x',{parentId:'v',text:'My note'})]);
 const r=insertVideoSummary(d,'v','Overview sentence.\n- 0:00 Intro https://youtu.be/abc\n  - Detail',{parseMarkdown,itemsToBullets,bullet,withNodes},()=>'s'+(++n));
 const head=r.doc.tables.bullets.find(b=>b.id===r.id);assert.equal(head.text,'Summary (Gemini)');assert.equal(head.parentId,'v');assert.equal(head.position,1);
 const under=r.doc.tables.bullets.filter(b=>b.parentId===r.id).map(b=>b.text.trim());assert.ok(under.includes('Overview sentence.'));assert.ok(under.some(t=>t.startsWith('0:00 Intro')));
 assert.ok(!r.doc.tables.bullets.some(b=>/https?:/.test(b.text)));
 assert.throws(()=>insertVideoSummary(d,'v','   ',{parseMarkdown,itemsToBullets,bullet,withNodes}),/empty summary/);
});

test('key check', async()=>{
 const ok=fake([200,{models:[]}]);await testGeminiKey(KEY,undefined,ok.fetcher);assert.match(ok.calls[0].url,/models\?pageSize=1$/);assert.equal(ok.calls[0].init.headers['x-goog-api-key'],KEY);
 await assert.rejects(testGeminiKey('bad',undefined,fake([400,{error:{message:'API key not valid.'}}]).fetcher),/rejected your API key/);
});
