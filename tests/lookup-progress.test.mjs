import test from 'node:test';import assert from 'node:assert/strict';
import {empty} from './.build/data.mjs';import {bullet} from '../src/domain.mjs';import {noteTrait,setTraitView} from '../src/traits-block.mjs';
import {withNodes} from '../src/workspace-nodes.mjs';
import {mergeList,listProgress,listItemIds,syncListProgress,itemKey} from '../src/lookup-progress.mjs';
import {taskCatalog} from '../src/tasks.mjs';
import {sourceById} from '../src/lookup-sources.mjs';
let n=0;const make=()=>'g'+(n++);
const shows=()=>{const d=empty();return withNodes(d,[bullet('c',{text:'Shows #TVSearch'}),bullet('s',{parentId:'c',text:'Severance'})]);};
const GROUPS=[{name:'Season 1',items:[{text:'S1E1 · Good News About Hell · 18 Feb 2022'},{text:'S1E2 · Half Loop · 18 Feb 2022'}]},{name:'Season 2',items:[{text:'S2E1 · Hello, Ms. Cobel · 17 Jan 2025'}]}];
const tick=(d,text)=>withNodes(d,d.tables.bullets.map(b=>b.text===text?{...b,taskState:'DONE'}:b));

test('a list adds collapsed seasons with episode checkboxes and a Watched count',()=>{
 const {doc,added}=mergeList(shows(),'s','tv',GROUPS,make);assert.equal(added,3);
 const seasons=doc.tables.bullets.filter(b=>b.parentId==='s'&&/^Season/.test(b.text));assert.deepEqual(seasons.map(b=>[b.text,b.collapsed]),[['Season 1',true],['Season 2',true]]);
 assert.ok(doc.tables.bullets.filter(b=>seasons.some(s=>s.id===b.parentId)).every(b=>b.taskState==='TODO'));
 assert.equal(noteTrait(doc,'s','Watched'),'0/3');
});

test('refreshing keeps ticks, notes and edits; only new episodes are appended',()=>{
 let {doc}=mergeList(shows(),'s','tv',GROUPS,make);doc=tick(doc,'S1E1 · Good News About Hell · 18 Feb 2022');
 const s1=doc.tables.bullets.find(b=>b.text==='Season 1');doc=withNodes(doc,[...doc.tables.bullets,bullet('mine',{parentId:s1.id,position:9,text:'my note about S1'})]);
 const more=[...GROUPS.slice(0,1),{name:'Season 2',items:[...GROUPS[1].items,{text:'S2E2 · Goodbye, Mrs. Selvig · 24 Jan 2025'}]}];
 const r=mergeList(doc,'s','tv',more,make);assert.equal(r.added,1);
 assert.equal(r.doc.tables.bullets.find(b=>b.text.startsWith('S1E1')).taskState,'DONE');assert.ok(r.doc.tables.bullets.some(b=>b.id==='mine'));
 assert.equal(noteTrait(r.doc,'s','Watched'),'1/4');assert.equal(itemKey('S2E2 · Goodbye'),'s2e2');
});

test('ticking anywhere recounts through the edit pipeline; deleting a season too',()=>{
 const {doc}=mergeList(shows(),'s','tv',GROUPS,make);
 const ticked=syncListProgress(doc,tick(doc,'S1E2 · Half Loop · 18 Feb 2022'),make);assert.equal(noteTrait(ticked,'s','Watched'),'1/3');
 const s2=ticked.tables.bullets.find(b=>b.text==='Season 2');
 const gone=syncListProgress(ticked,withNodes(ticked,ticked.tables.bullets.filter(b=>b.id!==s2.id&&b.parentId!==s2.id)),make);assert.equal(noteTrait(gone,'s','Watched'),'1/2');
 assert.equal(syncListProgress(doc,doc,make),doc,'no change, no work');
});

test('episode checkboxes stay off the Tasks page; a plain "Season 1" note elsewhere is untouched',()=>{
 let {doc}=mergeList(shows(),'s','tv',GROUPS,make);
 doc=withNodes(doc,[...doc.tables.bullets,bullet('p',{text:'Garden'}),bullet('ps',{parentId:'p',text:'Plan'}),bullet('season',{parentId:'ps',text:'Season 1'}),bullet('t',{parentId:'season',text:'Plant tomatoes',taskState:'TODO'})]);
 assert.deepEqual([...listItemIds(doc)].length,3);
 const tasks=taskCatalog(doc,'2026-11-28').tasks.map(t=>t.node.text);assert.deepEqual(tasks,['Plant tomatoes']);
 const after=syncListProgress(doc,tick(doc,'Plant tomatoes'),make);assert.equal(noteTrait(after,'ps','Watched'),null);
});

test('recipes count too: albums by recipe get Listened',()=>{
 let d=withNodes(empty(),[bullet('a',{text:'Records'}),bullet('ok',{parentId:'a',text:'OK Computer'})]);d=setTraitView(d,'a',{recipe:'album'});
 const {doc}=mergeList(d,'ok','album',[{name:'Tracks',items:[{text:'1. Airbag · 4:44'},{text:'2. Paranoid Android · 6:23'}]}],make);
 assert.equal(noteTrait(doc,'ok','Listened'),'0/2');assert.equal(noteTrait(syncListProgress(doc,tick(doc,'1. Airbag · 4:44'),make),'ok','Listened'),'1/2');
 assert.deepEqual(listProgress(doc,'ok'),{done:0,total:2});
});

async function withFetch(fn,run){const original=globalThis.fetch;globalThis.fetch=async(u,o)=>fn(new URL(String(u)),o);try{return await run();}finally{globalThis.fetch=original;}}
test('list fetchers: TMDB seasons in one request, earliest MusicBrainz release, numbered anime fallback, Last.fm single track',async()=>{
 await withFetch(u=>{if(!u.searchParams.get('append_to_response'))return Response.json({seasons:[{season_number:0},{season_number:1}]});
  return Response.json({'season/0':{episodes:[{episode_number:1,name:'Behind the scenes',air_date:'2022-01-01'}]},'season/1':{episodes:[{episode_number:1,name:'Pilot',air_date:'2022-02-18'}]}});},async()=>{
  const g=await sourceById('tmdb-tv').episodes('95396','k');assert.deepEqual(g.map(x=>[x.name,x.items[0].text]),[['Season 1','S1E1 · Pilot · 18 Feb 2022'],['Specials','Special 1 · Behind the scenes · 1 Jan 2022']]);});
 await withFetch(()=>Response.json({releases:[{date:'1997-07-01',media:[{tracks:[{number:'1',title:'Late',length:1000}]}]},{date:'1997-05-21',media:[{tracks:[{number:'1',title:'Airbag',length:284000}]},{tracks:[{number:'1',title:'Bonus',length:61000}]}]}]}),async()=>{
  const g=await sourceById('musicbrainz').episodes('b1392450-e666-3926-a536-22c65f834433');assert.deepEqual(g.map(x=>[x.name,x.items[0].text]),[['Disc 1','1. Airbag · 4:44'],['Disc 2','1. Bonus · 1:01']]);});
 await withFetch(()=>Response.json({data:{Media:{episodes:3,streamingEpisodes:[{title:'Episode 2 - Second'}]}}}),async()=>{
  const [g]=await sourceById('anilist-anime').episodes('1');assert.deepEqual(g.items.map(i=>i.text),['E1','E2 · Second','E3']);});
 await withFetch(()=>Response.json({album:{tracks:{track:{name:'Only',duration:200,'@attr':{rank:1}}}}}),async()=>{
  const [g]=await sourceById('lastfm').episodes('Artist/Album','k');assert.deepEqual(g.items.map(i=>i.text),['1. Only · 3:20']);});
});
