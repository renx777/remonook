import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{route} from '../cloud/worker.mjs';
import {syncSpaces} from './helpers/sync-space.mjs';
import {empty} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {withNodes} from '../src/workspace-nodes.mjs';
import {applyDocument,projectBuckets} from '../src/sync-buckets.mjs';
import {applyTool,TOOLS} from '../src/mcp-tools.mjs';
import {INBOX_ID} from '../src/inbox-node.mjs';
import {quickCapture} from '../src/quick-capture.mjs';

const kids=(doc,id)=>doc.tables.bullets.filter(n=>n.parentId===id).sort((a,b)=>a.position-b.position);

test('clip is a write tool', ()=>{const t=TOOLS.find(x=>x.name==='clip');assert.equal(t.scope,'write');assert.deepEqual(t.inputSchema.properties.kind.enum,['page','selection','link']);});

test('selection: creates the Inbox first, then a note with its source and paragraphs', ()=>{
 const doc=withNodes(empty(),[bullet('a',{text:'Existing'})]);
 const r=applyTool(doc,'clip',{url:'https://example.com/post#top',title:'  A  good   post ',kind:'selection',selection:'First paragraph.\n\nSecond   paragraph.\nThird line.',note:'Worth rereading'});
 const inbox=r.doc.tables.bullets.find(n=>n.id===INBOX_ID);assert.equal(inbox.parentId,null);assert.equal(inbox.position,0);
 assert.equal(r.doc.tables.bullets.find(n=>n.id==='a').position,1,'existing top-level notes move down');
 const [note]=kids(r.doc,INBOX_ID);assert.equal(note.text,'A good post');
 assert.deepEqual(kids(r.doc,note.id).map(n=>n.text),['Source: https://example.com/post','First paragraph.','Second paragraph.','Third line.','Worth rereading']);
 assert.equal(Object.keys(r.doc.web.bookmarks||{}).length,0,'a selection makes no bookmark');
 assert.throws(()=>applyTool(doc,'clip',{url:'https://example.com',kind:'selection',selection:'  '}),/selection is required/);
 assert.throws(()=>applyTool(doc,'clip',{url:'ftp://x',kind:'page'}),/http or https/);
});

test('page: a bookmark (deduplicated) with the reader copy, and the Inbox note opens it', ()=>{
 const snap={hash:'a'.repeat(64),size:1234,excerpt:'An excerpt',capturedAt:5,readingMinutes:4};
 let r=applyTool(empty(),'clip',{url:'https://example.com/a',title:'Article',kind:'page',tags:['#reading','ai']},{snapshot:snap});
 const [note]=kids(r.doc,INBOX_ID),b=Object.values(r.doc.web.bookmarks)[0];
 assert.equal(b.url,'https://example.com/a');assert.equal(b.title,'Article');assert.deepEqual(b.tags,['reading','ai']);
 assert.equal(b.snapshotHash,snap.hash);assert.equal(b.snapshotSize,1234);assert.equal(b.excerpt,'An excerpt');assert.equal(b.readingMinutes,4);
 assert.deepEqual(r.doc.web.bookmarkSources[note.id],{bookmarkId:b.id,url:b.url,title:'Article',snapshotHash:snap.hash});
 assert.match(r.result.text,/reader copy/);
 // Clipping the same page again reuses the bookmark and adds another Inbox note.
 r=applyTool(r.doc,'clip',{url:'https://example.com/a',title:'Article',kind:'page'});
 assert.equal(Object.keys(r.doc.web.bookmarks).length,1);assert.equal(kids(r.doc,INBOX_ID).length,2);
});

test('link: a bookmark without a copy; Inbox keeps its place; quick capture still works', ()=>{
 let doc=quickCapture(empty(),'Buy milk').doc;
 const r=applyTool(doc,'clip',{url:'https://example.com/b',kind:'link'});
 const notes=kids(r.doc,INBOX_ID);assert.deepEqual(notes.map(n=>n.text),['Buy milk','example.com']);
 const b=Object.values(r.doc.web.bookmarks)[0];assert.equal(b.snapshotHash,undefined);assert.match(r.result.text,/the link/);
 assert.equal(r.doc.tables.bullets.filter(n=>n.id===INBOX_ID).length,1);
});

test('limits: long selections are cut, at most 60 paragraphs', ()=>{
 const r=applyTool(empty(),'clip',{url:'https://example.com',kind:'selection',selection:Array.from({length:200},(_,i)=>'Paragraph '+i).join('\n')});
 const [note]=kids(r.doc,INBOX_ID);assert.equal(kids(r.doc,note.id).length,61);
});

function setup(){const db=new DatabaseSync(':memory:');db.exec(readFileSync('cloud/schema.sql','utf8'));const files=new Map();
 const env={FIREBASE_PROJECT_ID:'remo-test',ALLOWED_ORIGINS:'https://staging.remonook.com',DB:{prepare(sql){let p=[];return{bind(...a){p=a;return this;},async first(){return db.prepare(sql).get(...p)||null;},async all(){return{results:db.prepare(sql).all(...p)};},async run(){const r=db.prepare(sql).run(...p);return {meta:{changes:r.changes}};}};},async batch(list){db.exec('BEGIN');try{for(const s of list)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}},FILES:{async put(k,b){files.set(k,{size:b.length,bytes:b});},async head(k){return files.get(k)||null;},async get(k){const f=files.get(k);return f?{...f,body:new Blob([f.bytes]).stream(),text:async()=>new TextDecoder().decode(f.bytes)}:null;},async delete(k){files.delete(k);}}};env.SYNC_SPACE=syncSpaces(env);
 const send=async(method,path,body,auth='alice')=>{try{return await route(new Request('https://sync.test'+path,{method,headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),env,async t=>t);}catch(e){return Response.json({error:e.message,code:e.code},{status:e.status||500});}};
 return {db,env,files,send};
}
async function v3(f){const r=await(await f.send('GET','/sync/v3?since=0')).json();const states=new Map(Object.entries(r.updates)),before=projectBuckets(states).doc,doc=structuredClone(before);doc.tables.bullets=[bullet('root',{text:'Notes'})];
 const seeded=await f.send('POST','/sync/v3',{operationId:crypto.randomUUID(),updates:applyDocument(states,before,doc,{assetsBefore:[],assetsAfter:[],clientID:7}).updates,since:0});assert.equal(seeded.status,200);}

test('cloud: a clipped page stores its reader copy and links it from the bookmark', async()=>{
 const f=setup();await v3(f);
 const token=(await(await f.send('POST','/mcp/tokens',{name:'RemoNook Clipper',scopes:['read','write']})).json()).token;
 const call=async args=>(await(await f.send('POST','/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'clip',arguments:args}},token)).json()).result;
 const snapshot={schema:1,url:'https://news.example/story',title:'A story',html:'<p>Words words words</p>',text:'Words '.repeat(460),byline:'Ann',excerpt:'Words words'};
 const out=await call({url:'https://news.example/story',title:'A story',kind:'page',snapshot,idempotency_key:'k1'});
 assert.equal(out.isError,undefined,out.content?.[0]?.text);
 const state=f.env.SYNC_SPACE.live.get('alice').read(),b=Object.values(state.doc.web.bookmarks)[0];
 assert.match(b.snapshotHash,/^[a-f0-9]{64}$/);assert.equal(b.readingMinutes,2);
 const stored=f.files.get('alice/articles/'+b.snapshotHash);assert.ok(stored,'reader copy stored in R2');
 const article=JSON.parse(new TextDecoder().decode(stored.bytes));assert.equal(article.title,'A story');assert.equal(article.source,'clipper');
 assert.equal(f.db.prepare("SELECT state FROM article_snapshots WHERE uid=? AND hash=?").get('alice',b.snapshotHash).state,'ready');
 // The copy can be read back through the bookmarks route the reader uses.
 const read=await f.send('GET','/bookmarks/snapshots/'+b.snapshotHash);assert.equal(read.status,200);
 const inbox=state.doc.tables.bullets.find(n=>n.parentId===INBOX_ID);assert.equal(inbox.text,'A story');
 const bad=await call({url:'https://news.example/x',kind:'page',snapshot:{schema:2}});assert.equal(bad.isError,true);assert.match(bad.content[0].text,/Invalid reader copy/);
});

test('origins: the clipper extension may call /mcp, and nothing else', async()=>{
 const f=setup(),ext='chrome-extension://'+'a'.repeat(32),fetchFrom=(path,origin,method='POST')=>worker.fetch(new Request('https://sync.test'+path,{method,headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer rnk_bad'},...(method==='POST'?{body:'{}'}:{})}),f.env,{waitUntil(){}});
 let r=await fetchFrom('/mcp',ext,'OPTIONS');assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),ext);
 r=await fetchFrom('/mcp',ext);assert.notEqual(r.status,403);assert.equal(r.headers.get('Access-Control-Allow-Origin'),ext);
 assert.equal((await fetchFrom('/bookmarks/capture',ext)).status,403);
 assert.equal((await fetchFrom('/mcp','chrome-extension://not-an-id')).status,403);
 assert.equal((await fetchFrom('/mcp','https://evil.example')).status,403);
});
