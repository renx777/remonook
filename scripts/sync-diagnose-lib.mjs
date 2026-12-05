// Read-only analysis of a sync v3 account: how a full read is paged and timed, and what the stored
// bucket state is made of (live rows, deleted rows and their kept payloads, texts, client ids).
// Used by scripts/sync-diagnose.mjs and tests/sync-diagnose.test.mjs. Nothing here writes anything.
import {Y,unpack} from '../src/sync-crdt.mjs';
import {mergeUpdates,projectBuckets} from '../src/sync-buckets.mjs';

/** One full paged GET /sync/v3, with per-page timing. `get(url)` returns a fetch Response. */
export async function timedFullRead(api,get,now=()=>performance.now()){
 let states=new Map(),since=0,after='',target='';const pages=[],started=now();
 for(;;){
  const t0=now(),r=await get(`${api}/sync/v3?since=${since}&after=${encodeURIComponent(after)}&target=${encodeURIComponent(target)}`),t1=now();
  if(!r.ok)throw Error(`pull failed: ${r.status}`);
  const text=await r.text(),t2=now(),j=JSON.parse(text);
  const m0=now();states=mergeUpdates(states,j.updates);const m1=now();
  pages.push({ttfbMs:Math.round(t1-t0),downloadMs:Math.round(t2-t1),mergeMs:Math.round(m1-m0),bytes:text.length,buckets:Object.keys(j.updates||{}).length,first:Object.keys(j.updates||{})[0]||'',after:j.after||'',more:!!j.more,serverTiming:r.headers?.get?.('Server-Timing')||'',info:r.headers?.get?.('X-Sync-Pull')||''});
  if(!j.more){const p0=now(),doc=projectBuckets(states).doc,p1=now();
   return {states,revision:j.revision,notes:doc.tables.bullets.length,pages,totalMs:Math.round(now()-started),projectMs:Math.round(p1-p0),bytes:pages.reduce((a,p)=>a+p.bytes,0)};}
  after=j.after||'';target=String(j.target||'');if(!j.after)since=j.revision;
 }
}

/** What one bucket's state holds. Sizes are approximate JSON lengths of the decoded values. */
export function analyseBucket(id,state){
 const bytes=unpack(state),d=new Y.Doc();Y.applyUpdate(d,bytes);
 const rows=d.getMap('rows'),fields=d.getMap('fields');let live=0,deleted=0,deletedPayload=0,fieldCount=0,texts=0,deletedTexts=0;
 const gone=new Set();for(const [key,exists] of rows){if(exists)live++;else{deleted++;gone.add(key);}}
 for(const [key,value] of fields){fieldCount++;if(key.endsWith(',"_syncDeletedValue"]'))deletedPayload+=JSON.stringify(value??null).length;}
 for(const name of d.share.keys())if(name.startsWith('text:')){texts++;if(gone.has(name.slice(5)))deletedTexts++;}
 const clients=Y.decodeStateVector(Y.encodeStateVectorFromUpdate(bytes)).size;
 d.destroy();
 return {id,bytes:bytes.length,live,deleted,deletedPayload,fields:fieldCount,texts,deletedTexts,clients};
}

/** Totals and the largest buckets, for the report. */
export function analyseAccount(states){
 const buckets=[...states].map(([id,s])=>analyseBucket(id,s)),sum=k=>buckets.reduce((a,b)=>a+b[k],0);
 return {buckets:buckets.length,bytes:sum('bytes'),liveRows:sum('live'),deletedRows:sum('deleted'),deletedPayloadBytes:sum('deletedPayload'),texts:sum('texts'),deletedTexts:sum('deletedTexts'),maxClients:Math.max(0,...buckets.map(b=>b.clients)),largest:[...buckets].sort((a,b)=>b.bytes-a.bytes).slice(0,10)};
}

export const summarise=read=>({totalMs:read.totalMs,pages:read.pages.length,bytes:read.bytes,notes:read.notes,projectMs:read.projectMs,ttfbMs:read.pages.reduce((a,p)=>a+p.ttfbMs,0),downloadMs:read.pages.reduce((a,p)=>a+p.downloadMs,0),mergeMs:read.pages.reduce((a,p)=>a+p.mergeMs,0),slowestTtfbMs:Math.max(0,...read.pages.map(p=>p.ttfbMs))});
