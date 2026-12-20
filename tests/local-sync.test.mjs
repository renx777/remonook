import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {bullet} from '../src/domain.mjs';

globalThis.localStorage ??= (()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};})();
globalThis.window ??= {addEventListener(){},removeEventListener(){},dispatchEvent(){}};
const {LocalSyncEngine,recoveryQueue}=await import('./.build/local-sync.mjs');
const {load,save,empty,withNodes,syncOperation}=await import('./.build/data-store.mjs');

const WS='shared0001';
/** A small network: devices deliver messages in order; `settle` waits until all are handled. */
function network(intercept=()=>{}){
 const devices=new Map(),links=new Set();let inflight=0;
 const link=(a,b)=>{links.add(a+'>'+b);links.add(b+'>'+a);};
 const unlink=a=>{for(const l of [...links])if(l.includes(a))links.delete(l);};
 const add=(name,storage,{shared=true,timeout}={})=>{
  const ws=shared?[{id:WS,name:'Shared',storage}]:[];
  const engine=new LocalSyncEngine({send:async(peer,data)=>{if(!links.has(name+'>'+peer))throw Error('offline');
    const msg=JSON.parse(data);
    if(intercept(name,peer,msg)==='drop')return;
    data=JSON.stringify(msg);
    inflight++;setTimeout(()=>{devices.get(peer).engine.onMessage(name,data).finally(()=>inflight--);},1);}},{
   receiptTimeoutMs:1000,fileTimeoutMs:timeout,
   workspaces:()=>ws,
   addWorkspace:(id,n)=>{const w={id,name:n,storage};ws.push(w);return w;},
  });
  devices.set(name,{engine,storage,ws});return devices.get(name);
 };
 const connect=async()=>{for(const [name,d] of devices)await d.engine.setOnline([...devices.keys()].filter(p=>p!==name&&links.has(name+'>'+p)));};
 const settle=async()=>{for(let quiet=0;quiet<16;){await new Promise(r=>setTimeout(r,30));quiet=inflight?0:quiet+1;}};
 return {add,link,unlink,connect,settle,devices};
}
const projection=async storage=>(await syncOperation('inspect',{doc:null,assets:[]},storage)).doc;
const texts=doc=>doc.tables.bullets.map(n=>n.text).sort();
/** What the app does when a workspace is open: apply what arrived (and adopt it). */
async function open(storage){const current=await load(storage),r=await syncOperation('inspect',{doc:current,assets:[]},storage);if(r.needsApply)await save(current,{...r.doc,web:{...r.doc.web,deviceId:current?.web?.deviceId||r.doc.web.deviceId}},'local sync',new Map(),true,[],r.state,storage);}
async function edit(storage,change){await open(storage);const before=await load(storage);const after=withNodes(before,change(before.tables.bullets));await save(before,after,'edit',undefined,false,[],undefined,storage);}

test('local sync: first sync, concurrent edits, relaying through another device',async()=>{
 const net=network();
 // Device A has notes; B and C start empty (B is told about the workspace by A).
 const a=net.add('A','remo-web-local-devicea01'),b=net.add('B','remo-web-local-deviceb01',{shared:false}),c=net.add('C','remo-web-local-devicec01');
 const start=empty();start.tables.bullets=[bullet('trip',{text:'Trip to Kyoto'}),bullet('f1',{parentId:'trip',text:'Flights'})];
 await save(null,start,'initialize',undefined,false,[],undefined,a.storage);
 net.link('A','B');await net.connect();await net.settle();
 assert.equal(b.ws.length,1,'B added the workspace A syncs');
 assert.deepEqual(texts(await projection(b.storage)),['Flights','Trip to Kyoto']);
 // Both edit at the same time, including the same bullet: both edits are kept.
 await edit(a.storage,ns=>ns.map(n=>n.id==='f1'?{...n,text:'Flights booked'}:n));
 await edit(b.storage,ns=>[...ns,bullet('p1',{parentId:'trip',position:1,text:'Places to see'})]);
 a.engine.changed(a.storage);b.engine.changed(b.storage);await net.settle();
 const pa=await projection(a.storage),pb=await projection(b.storage);
 assert.deepEqual(texts(pa),['Flights booked','Places to see','Trip to Kyoto']);
 assert.deepEqual(texts(pb),texts(pa),'A and B converge');
 // A goes offline; C (never connected to A) gets A's notes through B.
 net.unlink('A');net.link('B','C');await net.connect();await net.settle();
 assert.deepEqual(texts(await projection(c.storage)),texts(pa));
 // C edits; A comes back and meets only C: A gets C's edit and nothing is lost on either side.
 await edit(c.storage,ns=>[...ns,bullet('c1',{text:'Packing list'})]);
 net.unlink('B');net.link('A','C');await net.connect();await net.settle();
 assert.deepEqual(texts(await projection(a.storage)),['Flights booked','Packing list','Places to see','Trip to Kyoto']);
 assert.deepEqual(texts(await projection(c.storage)),texts(await projection(a.storage)));
});

test('local sync: messages for unknown workspaces or with bad content are ignored',async()=>{
 const net=network();
 const a=net.add('A','remo-web-local-devicea02');
 await a.engine.onMessage('X','not json');
 await a.engine.onMessage('X',JSON.stringify({t:'updates',ws:'other00001',updates:{b1:'AAA='}}));
 await a.engine.onMessage('X',JSON.stringify({t:'updates',ws:WS,updates:{'../x':'AAA='}}));
 await a.engine.onMessage('X',JSON.stringify({t:'hello',ws:WS,vectors:{b1:'!!'}}));
 assert.equal(await load(a.storage),null,'nothing was written');
});

test('local sync: attachments travel by content hash',async()=>{
 const {manifest}=await import('./.build/local-sync.mjs');
 const {getAssets}=await import('./.build/data-store.mjs');
 const net=network();
 const a=net.add('A','remo-web-local-devicea03'),b=net.add('B','remo-web-local-deviceb03');
 const files=new Map([['media/photo.png',new Blob([new Uint8Array([137,80,78,71,1,2,3,4])],{type:'image/png'})]]);
 const start=empty();start.tables.bullets=[bullet('n1',{text:'With a photo'})];
 const saved=await save(null,start,'initialize',files,false,[],undefined,a.storage);
 await syncOperation('initialize',{response:{revision:0,updates:{}},doc:saved,assets:await manifest(files)},a.storage);
 net.link('A','B');await net.connect();await net.settle();
 const got=(await getAssets(b.storage)).get('media/photo.png');
 assert.ok(got,'B fetched the attachment');
 assert.deepEqual([...new Uint8Array(await got.arrayBuffer())],[137,80,78,71,1,2,3,4]);
 assert.equal(got.type,'image/png');
});

test('local sync carries bookshelf originals separately from note attachments',async()=>{
 const {cachedBook}=await import('./.build/book-cache.mjs');const {localBookScope}=await import('./.build/local-books.mjs');const {digest}=await import('./.build/data-store.mjs');
 const net=network(),a=net.add('A','remo-web-local-bookspeer01'),b=net.add('B','remo-web-local-bookspeer02');
 const original=new Blob(['%PDF-1.7\noriginal on A'],{type:'application/pdf'}),hash=await digest(await original.arrayBuffer()),id=crypto.randomUUID();
 const doc=empty();doc.web.readingBooks={[id]:{id,name:'Local.pdf',title:'Local',format:'pdf',size:original.size,hash,createdAt:1,position:0,deleted:false}};
 await cachedBook(localBookScope(a.storage),id+':'+hash,original);await save(null,doc,'book',undefined,false,[],undefined,a.storage);
 net.link('A','B');await net.connect();await net.settle();
 const received=await cachedBook(localBookScope(b.storage),id+':'+hash);assert.ok(received);assert.equal(await received.text(),await original.text());
 assert.deepEqual(await syncOperation('peer-assets',{},b.storage),[],'books do not enter the note attachment manifest');
 assert.equal((await projection(b.storage)).web.readingBooks[id].hash,hash);
});

async function seed(device){
 const doc=empty();
 doc.tables.bullets=[bullet('flight',{text:'Flights'})];
 await save(null,doc,'initialize',undefined,false,[],undefined,device.storage);
}

test('a newly learned workspace reaches an already connected peer and respects declines',async()=>{
 const net=network();
 const a=net.add('A','remo-web-local-relaya01'),b=net.add('B','remo-web-local-relayb01',{shared:false});
 const c=net.add('C','remo-web-local-relayc01',{shared:false}),d=net.add('D','remo-web-local-relayd01',{shared:false});
 d.engine.deps.addWorkspace=()=>null;
 await seed(a);
 net.link('B','C');net.link('B','D');await net.connect();await net.settle();
 net.link('A','B');await net.connect();await net.settle();
 assert.deepEqual(texts(await projection(c.storage)),['Flights']);
 assert.equal(d.ws.length,0);
 assert.equal(await load(d.storage),null);
 await b.engine.resyncAll();await net.settle();
 assert.equal(c.ws.length,1);
 assert.equal(d.ws.length,0);
});

for(const failure of ['workspaces','hello','updates']){
 test('automatic recovery after one rejected '+failure+' without a reconnect',async()=>{
  let failed=false;
  const net=network((from,to,msg)=>{
   if(from==='A'&&msg.t===failure&&!failed){failed=true;throw Error('send rejected');}
  });
  const a=net.add('A','remo-web-local-send'+failure+'a'),b=net.add('B','remo-web-local-send'+failure+'b',{shared:false});
  await seed(a);
  net.link('A','B');await net.connect();
  await new Promise(r=>setTimeout(r,1500));await net.settle();
  assert.equal(failed,true);
  assert.deepEqual(texts(await projection(b.storage)),['Flights']);
 });
}

test('lost batch and lost receipt recover automatically without duplicate notes',async()=>{
 let armed=false,lost=false,ackLost=false,token;
 const net=network((from,to,msg)=>{
  if(!armed)return;
  if(from==='A'&&msg.t==='updates'&&!lost){
   token=msg.receipt;lost=true;return 'drop';
  }
  if(from==='B'&&msg.t==='ack'&&!ackLost){ackLost=true;return 'drop';}
 });
 const a=net.add('A','remo-web-local-losta01'),b=net.add('B','remo-web-local-lostb01');
 await seed(a);net.link('A','B');await net.connect();await net.settle();
 armed=true;
 await edit(a.storage,ns=>[...ns,bullet('new',{text:'Booked'})]);
 a.engine.changed(a.storage);await net.settle();
 assert.ok(token);
 await a.engine.onMessage('C',JSON.stringify({t:'ack',ws:WS,receipt:token}));
 assert.deepEqual(texts(await projection(b.storage)),['Flights']);
 await new Promise(r=>setTimeout(r,3200));await net.settle();
 assert.equal(ackLost,true);
 assert.deepEqual(texts(await projection(b.storage)),['Booked','Flights']);
 await new Promise(r=>setTimeout(r,3200));await net.settle();
 assert.deepEqual(texts(await projection(b.storage)),['Booked','Flights']);
 assert.equal(a.engine.pending.size,0);
});

test('old peers still exchange updates without receipt extensions',async()=>{
 const net=network((from,to,msg)=>{
  if(msg.t==='hello')delete msg.receipts;
  if(msg.t==='updates')assert.equal(msg.receipt,undefined);
 });
 const a=net.add('A','remo-web-local-legacya1'),b=net.add('B','remo-web-local-legacyb1');
 await seed(a);net.link('A','B');await net.connect();await net.settle();
 assert.deepEqual(texts(await projection(b.storage)),['Flights']);
 assert.equal(a.engine.pending.size,0);
});

test('foreground reconciliation recovers a silent lost announcement even after engine restart',async()=>{
 let drop=true;
 const net=network((from,to,msg)=>{if(drop&&msg.t==='workspaces')return 'drop';});
 const a=net.add('A','remo-web-local-resumea1'),b=net.add('B','remo-web-local-resumeb1',{shared:false});
 await seed(a);
 net.link('A','B');await net.connect();await net.settle();
 assert.equal(b.ws.length,0);
 await a.engine.setOnline([]);
 const resumed=net.add('A',a.storage);
 await net.connect();await net.settle();
 assert.equal(b.ws.length,0);
 drop=false;
 await resumed.engine.setOnline(['B'],true);await net.settle();
 assert.deepEqual(texts(await projection(b.storage)),['Flights']);
});

test('reconnect rebuilds an unconfirmed edit from durable state after the sender restarts',async()=>{
 let drop=false;
 const net=network((from,to,msg)=>{if(drop&&from==='A'&&msg.t==='updates')return 'drop';});
 const a=net.add('A','remo-web-local-restarta1'),b=net.add('B','remo-web-local-restartb1');
 await seed(a);net.link('A','B');await net.connect();await net.settle();
 drop=true;
 await edit(a.storage,ns=>ns.map(n=>({...n,text:'Flights booked'})));
 a.engine.changed(a.storage);await net.settle();
 assert.deepEqual(texts(await projection(b.storage)),['Flights']);
 net.unlink('A');await net.connect();
 assert.equal(a.engine.pending.size,0);
 net.add('A',a.storage);drop=false;
 net.link('A','B');await net.connect();await net.settle();
 assert.deepEqual(texts(await projection(b.storage)),['Flights booked']);
});

const {syncOpenWorkspace,manifest:fileManifest}=await import('./.build/local-sync.mjs');
const {getAssets,digest}=await import('./.build/data-store.mjs');
const path='media/lesson.png',part=512*1024;
async function withFile(a,size){
 const blob=new Blob([new Uint8Array(size).fill(42)],{type:'image/png'});
 const files=new Map([[path,blob]]),doc=empty();
 doc.tables.bullets=[bullet('lesson',{text:'Read this now'})];
 const saved=await save(null,doc,'initialize',files,false,[],undefined,a.storage);
 await syncOperation('initialize',{response:{revision:0,updates:{}},doc:saved,assets:await fileManifest(files)},a.storage);
 return digest(await blob.arrayBuffer());
}
async function editor(b){
 let doc=await load(b.storage),assets=await getAssets(b.storage);
 return {
  get:()=>({doc,assets}),ready:true,canApply:()=>true,flush:async()=>{},
  attach:files=>{for(const [key,value] of files)assets.set(key,value);},
  apply:async(next,files,sync)=>{
   doc=await save(doc,next,'local sync',files,true,[],sync.state,b.storage);
   assets=files;
  },
  type:async()=>{doc=await save(doc,withNodes(doc,[...doc.tables.bullets,bullet('typing',{text:'Kept typing'})]),'edit',undefined,false,[],undefined,b.storage);},
 };
}
const runEditor=(b,h)=>syncOpenWorkspace(b.engine,b.ws[0],h,()=>assert.fail('unexpected deferral'));

test('text applies with missing files, edits retain the manifest and a restarted receiver resumes at the saved offset',async t=>{
 let stop=true;
 const requests=[];
 const net=network((from,to,msg)=>{
  if(msg.t==='want')requests.push(msg.offset);
  if(msg.t==='asset'){
   assert.ok(msg.data.length<=4*Math.ceil(part/3));
   if(stop&&msg.offset===part)return 'drop';
  }
 });
 const a=net.add('A','remo-web-local-partsaa01'),b=net.add('B','remo-web-local-partsbb01');
 t.after(async()=>{net.unlink('A');await net.connect();});
 const expected=await withFile(a,part*2+33);
 net.link('A','B');await net.connect();await net.settle();
 assert.deepEqual(requests,[0,part]);
 assert.deepEqual(b.engine.transfers.progress(WS),{count:1,active:1,bytes:part,total:part*2+33});
 let h=await editor(b);
 await runEditor(b,h);
 assert.deepEqual(texts(h.get().doc),['Read this now']);
 assert.equal(h.get().assets.size,0);
 await h.type();await runEditor(b,h);
 assert.equal((await syncOperation('peer-assets',{},b.storage))[0].hash,expected);
 net.unlink('A');await net.connect();await net.settle();
 const resumed=net.add('B',b.storage);
 h=await editor(resumed);
 await runEditor(resumed,h);
 assert.equal((await syncOperation('peer-assets',{},b.storage))[0].hash,expected);
 stop=false;requests.length=0;
 net.link('A','B');await net.connect();await net.settle();
 assert.deepEqual(requests,[part,2*part]);
 const before=h.get().doc;
 await runEditor(resumed,h);
 assert.deepEqual(texts(h.get().doc),['Kept typing','Read this now']);
 assert.equal(h.get().doc,before,'late file leaves the current editor alone');
 assert.equal(await digest(await h.get().assets.get(path).arrayBuffer()),expected);
});

test('a corrupt final part is never published and another peer can supply the file',async t=>{
 let corrupt=true;
 const net=network((from,to,msg)=>{
  if(to==='B'&&msg.t==='asset'&&corrupt&&msg.offset===part)msg.data='AQ'+msg.data.slice(2);
 });
 const a=net.add('A','remo-web-local-corrupta1'),b=net.add('B','remo-web-local-corruptb1'),c=net.add('C','remo-web-local-corruptc1');
 t.after(async()=>{net.unlink('A');net.unlink('C');await net.connect();});
 const expected=await withFile(a,part+11);
 net.link('A','B');net.link('A','C');await net.connect();await net.settle();
 assert.equal((await getAssets(b.storage)).size,0);
 assert.ok((await getAssets(c.storage)).has(path));
 corrupt=false;net.unlink('A');net.link('B','C');await net.connect();await net.settle();
 assert.equal(await digest(await (await getAssets(b.storage)).get(path).arrayBuffer()),expected);
});

test('legacy request and whole file response interoperate with new peers',async()=>{
 const net=network((from,to,msg)=>{
  if(msg.t==='want'){delete msg.offset;delete msg.path;}
  if(msg.t==='asset')assert.equal(msg.offset,undefined);
 });
 const a=net.add('A','remo-web-local-oldfilea1'),b=net.add('B','remo-web-local-oldfileb1');
 const expected=await withFile(a,part+17);
 net.link('A','B');await net.connect();await net.settle();
 assert.equal(await digest(await (await getAssets(b.storage)).get(path).arrayBuffer()),expected);
});

test('a silent source times out and another online peer serves the same hash',async t=>{
 const asked=[];
 const net=network((from,to,msg)=>{
  if(from==='B'&&msg.t==='want')asked.push(to);
  if(from==='A'&&to==='B'&&msg.t==='asset')return 'drop';
 });
 const a=net.add('A','remo-web-local-fallbacka1'),c=net.add('C','remo-web-local-fallbackc1');
 const expected=await withFile(a,part+15);
 net.link('A','C');await net.connect();await net.settle();
 const b=net.add('B','remo-web-local-fallbackb1',{timeout:150});
 t.after(async()=>{net.unlink('A');net.unlink('C');await net.connect();});
 net.link('A','B');net.link('B','C');await net.connect();await net.settle();
 await new Promise(r=>setTimeout(r,400));await net.settle();
 assert.deepEqual(asked,['A','C','C'],'stay with the working peer for the rest of the transfer');
 assert.equal(await digest(await (await getAssets(b.storage)).get(path).arrayBuffer()),expected);
});

test('pending files can be explicitly purged without a later resurrection',async t=>{
 const net=network((from,to,msg)=>msg.t==='asset'?'drop':undefined);
 const a=net.add('A','remo-web-local-purgeaa01'),b=net.add('B','remo-web-local-purgebb01');
 t.after(async()=>{net.unlink('A');await net.connect();});
 await withFile(a,256);net.link('A','B');await net.connect();await net.settle();
 const h=await editor(b);await runEditor(b,h);
 const before=h.get().doc;
 const doc=await save(before,before,'purge',undefined,false,[path],undefined,b.storage);
 await syncOperation('peer-stage',{doc,assets:[]},b.storage);
 assert.deepEqual(await syncOperation('peer-assets',{},b.storage),[]);
});

test('note matches require peer evidence, survive restart as history only and are scoped to each workspace',async()=>{
 let blocked=false;
 const net=network((from,to,msg)=>blocked && msg.t==='updates'?'drop':undefined);
 const a=net.add('A','remo-web-local-statusaa'),b=net.add('B','remo-web-local-statusbb');
 await seed(a);
 assert.equal(a.engine.progress(WS,'B').at,0);
 net.link('A','B');await net.connect();await net.settle();
 assert.equal(a.engine.progress(WS,'B').confirmed,true);
 assert.equal(b.engine.progress(WS,'A').confirmed,true);
 const at=a.engine.progress(WS,'B').at;
 assert.ok(at>0);
 assert.equal(a.engine.progress(WS,'C').at,0);
 blocked=true;
 a.engine.markEditing(WS);
 assert.equal(a.engine.progress(WS,'B').confirmed,false);
 await edit(a.storage,ns=>[...ns,bullet('later',{text:'Undelivered'})]);
 a.engine.changed(a.storage);a.engine.staged(WS);await net.settle();
 assert.ok(a.engine.progress(WS,'B').pending);
 assert.equal(a.engine.progress(WS,'B').confirmed,false);
 assert.equal(a.engine.progress(WS,'B').at,at);
 net.unlink('A');await net.connect();
 const restart=net.add('A',a.storage);
 assert.equal(restart.engine.progress(WS,'B').confirmed,false);
 assert.equal(restart.engine.progress(WS,'B').at,at);
 assert.equal(net.add('Z','remo-web-local-statuszz').engine.progress(WS,'B').at,0);
});

test('device summary never marks disabled, offline, incomplete or unconfirmed work as synced',async()=>{
 const {describeSync}=await import('../src/local-activity.ts');
 const peer={name:'Laptop',id:'a',online:true},network={enabled:true,peers:[peer]};
 const data={confirmed:true,at:100,pending:0,retrying:false};
 const files={count:0,active:0,bytes:0,total:0};
 const src={progress:()=>data,transfers:{progress:()=>files}};
 const summary=()=>describeSync(WS,network,src);
 assert.equal(summary().state,'ok');
 src.saveStatus=()=> 'Saving…';assert.equal(summary().state,'pending');
 src.saveStatus=()=> 'Changes not saved';assert.equal(summary().state,'error');
 src.saveStatus=()=> 'Saved on this device';
 assert.equal(describeSync(WS,network,src,true).state,'error');
 network.enabled=false;assert.equal(summary().state,'local');network.enabled=true;
 peer.online=false;assert.equal(summary().label,'Devices offline');peer.online=true;
 network.peers.push({...peer,id:'b',online:false});assert.equal(summary().label,'1 of 2 online');network.peers.pop();
 data.confirmed=false;assert.equal(summary().state,'pending');
 data.pending=1;assert.equal(summary().label,'Sending changes…');
 data.retrying=true;assert.equal(summary().label,'Retrying sync…');
 Object.assign(data,{confirmed:true,pending:0,retrying:false});
 Object.assign(files,{count:2,active:1,bytes:512,total:1024});
 assert.equal(summary().percent,50);assert.equal(summary().label,'Downloading 2 files');
 files.active=0;assert.equal(summary().label,'Waiting for 2 files');
 network.peers=[];assert.equal(summary().label,'Pair a device');
});

test('a wake burst during a status read forces exactly one follow-up exchange', async () => {
  const calls = [];
  const gate = Promise.withResolvers();
  const refresh = recoveryQueue(async force => {
    calls.push(force);
    await gate.promise;
  });
  const done = refresh();
  await Promise.resolve();
  refresh(true);
  refresh(true);
  refresh();
  assert.deepEqual(calls, [false]);
  gate.resolve();
  await done;
  assert.deepEqual(calls, [false, true]);
  await refresh();
  assert.deepEqual(calls, [false, true, false]);
});
