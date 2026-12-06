import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {route} from '../cloud/worker.mjs';
import {syncSpaces} from './helpers/sync-space.mjs';
import {bullet} from '../src/domain.mjs';
import {applyDocument,mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';
import {timedFullRead,analyseAccount,summarise} from '../scripts/sync-diagnose-lib.mjs';

function setup(){const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync('cloud/schema.sql','utf8'));
 const stmt=sql=>{let p=[];return {bind(...a){p=a;return this;},async first(){return sqlite.prepare(sql).get(...p)||null;},async all(){return {results:sqlite.prepare(sql).all(...p)};},async run(){const r=sqlite.prepare(sql).run(...p);return {meta:{changes:r.changes}};},exec(){sqlite.prepare(sql).run(...p);}};};
 const env={DB:{prepare:stmt,async batch(list){sqlite.exec('BEGIN');try{for(const s of list)s.exec();sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}return [];}}};env.SYNC_SPACE=syncSpaces(env);return env;}
const call=(env,method,path,body)=>route(new Request('https://sync.test'+path,{method,headers:{Authorization:'Bearer alice','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env,async t=>t);
let n=0;const op=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;

test('full-read timing and state analysis see live and deleted rows', async()=>{
 const env=setup(),get=url=>call(env,'GET',url.replace('https://sync.test',''));
 let read=await timedFullRead('https://sync.test',get);let states=read.states,since=read.revision;
 const push=async edit=>{const before=projectBuckets(states).doc,after=structuredClone(before);edit(after);const out=applyDocument(states,before,after,{clientID:9});const r=await(await call(env,'POST','/sync/v3',{operationId:op(),updates:out.updates,since})).json();states=mergeUpdates(out.states,r.updates);since=r.revision;};
 await push(d=>{d.tables.bullets.push(...Array.from({length:40},(_,i)=>bullet('n'+i,{text:'Note '+i,position:i})));});
 await push(d=>{d.tables.bullets=d.tables.bullets.filter(b=>!/^n(1\d)$/.test(b.id));});
 read=await timedFullRead('https://sync.test',get);
 assert.equal(read.notes,30);assert.ok(read.pages.length>=1);
 const page=read.pages[0];assert.match(page.serverTiming,/queue;dur=\d+, object;dur=\d+/);assert.match(page.info,/^buckets=\d+;bytes=\d+;more=0;object_colo=\?;edge_colo=\?;wire=\d+;device_encoding=identity$/);assert.match(page.serverTiming,/transfer;dur=\d+/);
 const wire=Number(page.info.match(/wire=(\d+)/)[1]),bytes=Number(page.info.match(/bytes=(\d+)/)[1]);assert.ok(wire<bytes,'pages cross the object-to-Worker hop gzipped by default');
 const plain=await timedFullRead('https://sync.test',url=>get(url+'&compress=0'));assert.equal(plain.notes,30);assert.equal(Number(plain.pages[0].info.match(/wire=(\d+)/)[1]),Number(plain.pages[0].info.match(/bytes=(\d+)/)[1]),'compress=0 sends the page as is');
 const s=summarise(read);assert.equal(s.pages,read.pages.length);assert.ok(s.bytes>0);
 const a=analyseAccount(read.states);
 assert.equal(a.liveRows>=30,true);assert.equal(a.deletedRows,10);assert.ok(a.deletedPayloadBytes>0);assert.ok(a.texts>=40);assert.equal(a.deletedTexts,10);
 assert.ok(a.largest.length>0&&a.largest[0].bytes>=a.largest.at(-1).bytes);
});

test('a device that accepts gzip gets the gzipped page as is; others get plain JSON', async()=>{
 const env=setup();
 const get=(enc)=>route(new Request('https://sync.test/sync/v3?since=0',{headers:{Authorization:'Bearer alice',...(enc?{'Accept-Encoding':enc}:{})}}),env,async t=>t);
 const plain=await get(),json=await plain.text();assert.equal(plain.headers.get('Content-Encoding'),null);assert.equal(JSON.parse(json).protocol,3);
 const zipped=await get('gzip, deflate, br');assert.equal(zipped.headers.get('Content-Encoding'),'gzip');assert.match(zipped.headers.get('X-Sync-Pull'),/device_encoding=gzip/);
 const raw=new Uint8Array(await zipped.arrayBuffer());assert.deepEqual([raw[0],raw[1]],[0x1f,0x8b],'gzip bytes');
 const decoded=await new Response(new Response(raw).body.pipeThrough(new DecompressionStream('gzip'))).text();assert.deepEqual(JSON.parse(decoded),JSON.parse(json));
 assert.equal((await get('identity')).headers.get('Content-Encoding'),null);
});

