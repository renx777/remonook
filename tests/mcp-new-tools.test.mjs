import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {route} from '../cloud/worker.mjs';import {syncSpaces} from './helpers/sync-space.mjs';import {empty} from './.build/data.mjs';import {bullet} from '../src/domain.mjs';
import {applyDocument,projectBuckets} from '../src/sync-buckets.mjs';
import {applyTool,readTool,TOOLS,prepareImage,imageBytesFromArgs,fetchImageUrl} from '../src/mcp-tools.mjs';
import {noteTrait,traitView,setTraitView} from '../src/traits-block.mjs';import {bulletView} from '../src/bullet-views.mjs';
const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const base=()=>{const d=empty();d.tables.bullets=[bullet('root',{text:'Notes'})];return d;};
const text=t=>t.result.text;

test('the new tools are listed with scopes and schemas',()=>{
 for(const n of ['set_traits','create_collection','add_collection_items','add_episode_list','list_tags','list_templates','apply_template','add_calendar_event','add_image']){const t=TOOLS.find(x=>x.name===n);assert.ok(t,n);assert.ok(['read','write'].includes(t.scope));assert.equal(t.inputSchema.type,'object');}
});

test('collections: a book collection with recipe and grid layout; items with Traits; set and remove Traits',()=>{
 let r=applyTool(base(),'create_collection',{title:'Reading list',kind:'book',layout:'table'});const cid=r.result.ids[0];let d=r.doc;
 assert.equal(d.tables.bullets.find(n=>n.id===cid).text,'Reading list #views');assert.equal(traitView(d,cid).recipe,'book');assert.equal(bulletView(d,cid),'table');
 r=applyTool(d,'add_collection_items',{collection_id:cid,items:[{title:'Dune',traits:{Author:'Frank Herbert',Rating:'5'}},{title:'Hyperion'}]});d=r.doc;
 const [dune,hyperion]=r.result.ids;assert.equal(d.tables.bullets.find(n=>n.id===dune).text,'Dune');assert.equal(noteTrait(d,dune,'Author'),'Frank Herbert');assert.equal(noteTrait(d,hyperion,'Author'),'','recipe Traits are ready to fill');
 d=applyTool(d,'set_traits',{id:dune,traits:{Status:'Reading',Rating:null}}).doc;assert.equal(noteTrait(d,dune,'Status'),'Reading');assert.equal(noteTrait(d,dune,'Rating'),null);
 assert.throws(()=>applyTool(d,'set_traits',{id:dune,traits:{}}),/1–40 traits/);
});

test('episode lists merge, keep ticks and keep the Watched count; any AI edit recounts',()=>{
 let d=base();d.tables.bullets.push(bullet('tv',{text:'Shows #TVSearch'}),bullet('sev',{parentId:'tv',text:'Severance'}));
 let r=applyTool(d,'add_episode_list',{id:'sev',groups:[{name:'Season 1',items:['S1E1 · Good News About Hell','S1E2 · Half Loop']}]});d=r.doc;
 assert.equal(noteTrait(d,'sev','Watched'),'0/2');const e1=d.tables.bullets.find(n=>n.text.startsWith('S1E1'));
 d=applyTool(d,'update_note',{id:e1.id,version:readTool(d,'search',{query:'Good News'}).text.match(/v=(\w+)/)[1],task_state:'DONE'}).doc;assert.equal(noteTrait(d,'sev','Watched'),'1/2','an AI tick recounts');
 r=applyTool(d,'add_episode_list',{id:'sev',groups:[{name:'Season 1',items:['S1E1 · Good News About Hell','S1E3 · In Perpetuity']}]});assert.match(text(r),/Added 1 item .*1 were already there/);assert.equal(noteTrait(r.doc,'sev','Watched'),'1/3');
 assert.throws(()=>applyTool(d,'add_episode_list',{id:'sev',groups:[{name:'Chapter 1',items:['x']}]}),/Season N/);
});

test('tags, templates and calendar reminders',()=>{
 let d=base();d.tables.bullets.push(bullet('a',{text:'Plan #work #views'}));d.web.tags={work:{pinned:true}};
 const tags=readTool(d,'list_tags',{}).text;assert.match(tags,/Pinned: #work/);assert.match(tags,/#views \(1\)/);assert.match(tags,/#MovieSearch: Look up movies/);
 const tpl=readTool(d,'list_templates',{}).text;assert.match(tpl,/Meeting <!-- template_id=builtin-meeting -->.*variables: title/);
 const r=applyTool(d,'apply_template',{template_id:'builtin-meeting',parent_id:'root',variables:{title:'Kickoff'}});assert.match(r.doc.tables.bullets.find(n=>n.id===r.result.ids[0]).text,/^Kickoff · \d{4}-\d{2}-\d{2}$/);
 assert.throws(()=>applyTool(d,'apply_template',{template_id:'builtin-meeting'}),/Fill in title/);
 const c=applyTool(d,'add_calendar_event',{title:'Mum birthday',date:'2027-03-14',kind:'birthday'});const ev=c.doc.web.calendarEvents.at(-1);assert.deepEqual([ev.title,ev.date,ev.repeat,ev.leadDays],['Mum birthday','2027-03-14','yearly',7]);
 assert.throws(()=>applyTool(d,'add_calendar_event',{title:'x',date:'14/03/2027'}),/YYYY-MM-DD/);
});

test('images: real bytes only, size cap, data URLs; a new captioned bullet or an existing one',async()=>{
 const bytes=imageBytesFromArgs({image_base64:'data:image/png;base64,'+PNG}),img=await prepareImage(bytes);
 assert.equal(img.mimeType,'image/png');assert.match(img.fileName,/^ai-[0-9a-f]{24}\.png$/);assert.equal(img.hash.length,64);
 await assert.rejects(prepareImage(new TextEncoder().encode('<svg onload=alert(1)>')),/not a PNG, JPEG, WebP or GIF/);
 await assert.rejects(prepareImage(new Uint8Array(2*1024*1024+1).fill(0xff)),/up to 2 MB/);
 assert.throws(()=>imageBytesFromArgs({image_base64:'not base64!'}),/not valid base64/);
 let r=applyTool(base(),'add_image',{caption:'A robot reading',parent_id:'root',credit:'Generated by ChatGPT'},{image:img});
 const id=r.result.ids[0],m=r.doc.tables.media.at(-1);assert.equal(r.doc.tables.bullets.find(n=>n.id===id).text,'A robot reading');assert.deepEqual([m.bulletId,m.fileName,m.mimeType,m.credit],[id,img.fileName,'image/png','Generated by ChatGPT']);
 assert.deepEqual(r.assets,[{path:'media/'+img.fileName,hash:img.hash,size:img.size,type:'image/png'}]);
 r=applyTool(base(),'add_image',{attach_to:'root'},{image:img});assert.equal(r.doc.tables.media.at(-1).bulletId,'root');assert.equal(r.doc.tables.bullets.length,1);
 assert.throws(()=>applyTool(base(),'add_image',{}),/image_base64 or image_url/);
 await assert.rejects(fetchImageUrl('http://example.com/a.png'),/https/);
 const huge=await fetchImageUrl('https://img.test/a.png',async()=>new Response(new Uint8Array(10),{headers:{'content-length':'10'}}));assert.equal(huge.length,10);
 await assert.rejects(fetchImageUrl('https://img.test/b.png',async()=>new Response('x',{status:403})),/403/);
});

// Cloud MCP end to end on a sync v3 account: the image is stored in R2, counted against quota, and
// the media row and asset manifest arrive together, so a device downloads it like any attachment.
function setup(){const db=new DatabaseSync(':memory:');db.exec(readFileSync('cloud/schema.sql','utf8'));const files=new Map();
 const env={DB:{prepare(sql){let p=[];return{bind(...a){p=a;return this;},async first(){return db.prepare(sql).get(...p)||null;},async all(){return{results:db.prepare(sql).all(...p)};},async run(){const r=db.prepare(sql).run(...p);return {meta:{changes:r.changes}};}};},async batch(list){db.exec('BEGIN');try{for(const s of list)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}},FILES:{async put(k,b){files.set(k,{size:b.length,bytes:b});},async head(k){return files.get(k)||null;},async get(k){const f=files.get(k);return f?{...f,body:new Blob([f.bytes]).stream()}:null;},async delete(k){files.delete(k);}}};env.SYNC_SPACE=syncSpaces(env);
 const send=async(method,path,body,auth='alice')=>{try{return await route(new Request('https://sync.test'+path,{method,headers:{Authorization:'Bearer '+auth,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),env,async t=>t);}catch(e){return Response.json({error:e.message,code:e.code},{status:e.status||500});}};
 return {db,env,files,send};
}
test('cloud MCP add_image on sync v3: stored once in R2, counted, committed with its asset entry, downloadable',async()=>{
 const f=setup();let r=await(await f.send('GET','/sync/v3?since=0')).json();const states=new Map(Object.entries(r.updates)),before=projectBuckets(states).doc,doc=structuredClone(before);doc.tables.bullets=[bullet('root',{text:'Notes'})];
 const seeded=await f.send('POST','/sync/v3',{operationId:crypto.randomUUID(),updates:applyDocument(states,before,doc,{assetsBefore:[],assetsAfter:[],clientID:7}).updates,since:0});assert.equal(seeded.status,200,await seeded.clone().text());
 const token=(await(await f.send('POST','/mcp/tokens',{name:'ChatGPT',scopes:['read','write']})).json()).token;
 const call=async(name,args)=>{const res=await f.send('POST','/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},token);return (await res.json()).result;};
 const out=await call('add_image',{image_base64:PNG,caption:'Generated cover',parent_id:'root',credit:'Generated by ChatGPT',idempotency_key:'img1'});
 assert.equal(out.isError,undefined,out.content[0].text);const img=await prepareImage(imageBytesFromArgs({image_base64:PNG}));
 assert.ok(f.files.has('alice/'+img.hash),'bytes stored in R2 under the account');assert.equal(f.db.prepare('SELECT size FROM assets WHERE uid=? AND hash=?').get('alice',img.hash)?.size,img.size,'counted against the quota');
 const state=f.env.SYNC_SPACE.live.get('alice').read();const media=state.doc.tables.media.find(m=>m.fileName===img.fileName);
 assert.ok(media,'media row committed');assert.equal(state.doc.tables.bullets.find(n=>n.id===media.bulletId).text,'Generated cover');
 assert.ok(state.assets.some(a=>a.path==='media/'+img.fileName&&a.hash===img.hash&&a.size===img.size),'asset entry committed with it');
 const download=await f.send('GET','/assets/'+img.hash);assert.equal(download.status,200);assert.equal((await download.arrayBuffer()).byteLength,img.size);
 // A retry with the same key changes nothing; a non-image is refused before anything is stored.
 assert.match((await call('add_image',{image_base64:PNG,caption:'Generated cover',parent_id:'root',credit:'Generated by ChatGPT',idempotency_key:'img1'})).content[0].text,/Already applied/);
 const bad=await call('add_image',{image_base64:Buffer.from('hello').toString('base64'),parent_id:'root'});assert.equal(bad.isError,true);assert.match(bad.content[0].text,/not a PNG/);assert.equal(f.files.size,1);
 // Traits through the cloud path too.
 const t=await call('set_traits',{id:'root',traits:{Status:'Active'}});assert.equal(t.isError,undefined,t.content[0].text);
 f.db.close();
});
