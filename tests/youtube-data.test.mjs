import test from 'node:test';
import assert from 'node:assert/strict';
import {empty} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {withNodes} from '../src/workspace-nodes.mjs';
import {noteTrait,setNoteTrait,traitView,arrangeCollection,smartMembers,TRAIT_RECIPES} from '../src/traits-block.mjs';
import {youtubeLessonNeighbors} from '../src/youtube-course.mjs';
import {bulletView} from '../src/bullet-views.mjs';
import {syncListProgress} from '../src/lookup-progress.mjs';
import {sourceById,sourcesFor,createLookupNote,defaultFieldIds,planTraits,importPlaylist,addChapters,lookupKind,KINDS} from '../src/lookup-sources.mjs';
import {youtubeRef,formatLength,formatMinutes,chaptersFrom,videoRecordToLookup,setYoutubeTransport,youtubeVideo,clearYoutubeCache} from '../src/youtube.mjs';
import {applyTool} from '../src/mcp-tools.mjs';

let n=0;const make=()=>'id'+(++n);
const v=(id,title,secs,extra={})=>({id,title,channel:'Teacher',published:'2025-01-0'+(n%9+1),durationSeconds:secs,thumbnail:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,...extra});
const playlist=items=>({id:'PLcourse123',title:'Rust course',channel:'Teacher',items});

test('links: videos, shorts, youtu.be, playlists and start times', ()=>{
 assert.deepEqual(youtubeRef('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s'),{video:'dQw4w9WgXcQ',list:'',start:90});
 assert.deepEqual(youtubeRef('youtu.be/dQw4w9WgXcQ?t=42'),{video:'dQw4w9WgXcQ',list:'',start:42});
 assert.equal(youtubeRef('https://m.youtube.com/shorts/dQw4w9WgXcQ').video,'dQw4w9WgXcQ');
 assert.deepEqual(youtubeRef('https://www.youtube.com/playlist?list=PLabcdefghij'),{video:'',list:'PLabcdefghij',start:0});
 assert.equal(youtubeRef('dQw4w9WgXcQ').video,'dQw4w9WgXcQ');
 assert.equal(youtubeRef('https://vimeo.com/123'),null);assert.equal(youtubeRef('rust tutorial'),null);
});

test('lengths, minutes and chapters', ()=>{
 assert.equal(formatLength(750),'12:30');assert.equal(formatLength(3735),'1:02:15');assert.equal(formatLength(0),'');
 assert.equal(formatMinutes(750),'12.5');assert.equal(formatMinutes(0),'');
 assert.deepEqual(chaptersFrom('Intro text\n0:00 Intro\n1:30 - Setup\n(12:05) Wrap up').map(c=>[c.start,c.title]),[[0,'Intro'],[90,'Setup'],[725,'Wrap up']]);
 assert.deepEqual(chaptersFrom('0:00 A\n1:00 B'),[],'fewer than three');
 assert.deepEqual(chaptersFrom('0:10 A\n1:00 B\n2:00 C'),[],'must start at 0:00');
 assert.deepEqual(chaptersFrom('0:00 A\n2:00 B\n1:00 C'),[],'must increase');
});

test('the video recipe and lookup kind are ordinary Traits and collections', ()=>{
 assert.deepEqual(TRAIT_RECIPES.video,['Channel','Minutes','Status','Cover','YouTube']);
 assert.deepEqual(sourcesFor('video').map(s=>s.id),['youtube','youtube-playlists']);assert.equal(KINDS.video.tag,'youtubesearch');
 const d=withNodes(empty(),[bullet('c',{text:'Watch later #views #YouTubeSearch'})]);assert.equal(lookupKind(d,'c',''),'video');
 const src=sourceById('youtube');assert.equal(src.idFromLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),'dQw4w9WgXcQ');
 assert.equal(sourceById('youtube-playlists').idFromLink('https://www.youtube.com/playlist?list=PLabcdefghij'),'PLabcdefghij');
});

test('a video item: Traits from the record, Status starts To watch and refresh never resets it', ()=>{
 const src=sourceById('youtube'),rec=videoRecordToLookup(v('dQw4w9WgXcQ','Ownership explained',750));
 let d=withNodes(empty(),[bullet('c',{text:'Watch later #views'})]);
 const r=createLookupNote(d,'c',src,rec,defaultFieldIds(src),make);d=src.afterCreate(r.doc,r.id,rec,make);
 assert.equal(noteTrait(d,r.id,'Channel'),'Teacher');assert.equal(noteTrait(d,r.id,'Minutes'),'12.5');assert.equal(noteTrait(d,r.id,'Length'),'12:30');
 assert.equal(noteTrait(d,r.id,'YouTube'),'https://www.youtube.com/watch?v=dQw4w9WgXcQ');assert.equal(noteTrait(d,r.id,'Status'),'To watch');
 d=setNoteTrait(d,r.id,'Status','Watched',make);
 assert.ok(!planTraits(d,r.id,src,{...rec,status:'To watch'},defaultFieldIds(src),true).some(c=>c.key==='Status'),'Status is not a lookup field');
});

test('playlist import: a #views collection with a Watched count, saved views, append-only refresh', ()=>{
 let d=withNodes(empty(),[bullet('p',{text:'Rust course'})]);
 d=importPlaylist(d,'p',playlist([v('aaaaaaaaaaa','Part 1',600),v('bbbbbbbbbbb','Part 2',1500),v('ccccccccccc','Part 3',300)]),make);
 const p=d.tables.bullets.find(x=>x.id==='p');assert.match(p.text,/#views$/);
 assert.equal(traitView(d,'p').recipe,'video');assert.equal(bulletView(d,'p'),'grid');
 assert.deepEqual(traitView(d,'p').tabs.map(t=>t.name),['All','To watch','Short ones']);assert.equal(traitView(d,'p').active,traitView(d,'p').tabs[0].id);
 const items=d.tables.bullets.filter(x=>x.parentId==='p'&&!x.traitsBlock);assert.deepEqual(items.map(x=>x.text),['Part 1','Part 2','Part 3']);
 assert.equal(noteTrait(d,'p','Watched'),'0/3');
 // Collections sort, filter and total the numeric Minutes like any Trait.
 const short=arrangeCollection(d,items,{...traitView(d,'p'),conditions:[{key:'Minutes',op:'lt',value:'15'}],sort:'Minutes',dir:'asc'});
 assert.deepEqual(short.map(x=>x.text),['Part 3','Part 1']);
 // Ticking one as Watched updates the count through the normal edit path.
 const before=d;d=setNoteTrait(d,items[1].id,'Status','Watched',make);d=syncListProgress(before,d,make);
 assert.equal(noteTrait(d,'p','Watched'),'1/3');
 // Re-import appends only the new video and keeps the edited one.
 d=setNoteTrait(d,items[0].id,'Channel','My note',make);
 d=importPlaylist(d,'p',playlist([v('aaaaaaaaaaa','Part 1 (renamed)',600),v('bbbbbbbbbbb','Part 2',1500),v('ccccccccccc','Part 3',300),v('ddddddddddd','Part 4',900)]),make);
 const after=d.tables.bullets.filter(x=>x.parentId==='p'&&!x.traitsBlock);assert.deepEqual(after.map(x=>x.text),['Part 1','Part 2','Part 3','Part 4']);
 assert.equal(noteTrait(d,items[0].id,'Channel'),'My note');assert.equal(noteTrait(d,'p','Watched'),'1/4');
 assert.equal(traitView(d,'p').tabs.length,3,'saved views are added once');
});

test('collections without a Watched Trait are never given one', ()=>{
 let d=withNodes(empty(),[bullet('c',{text:'Books #views'})]);const src=sourceById('youtube'),rec=videoRecordToLookup(v('aaaaaaaaaaa','A',60));
 const r=createLookupNote(d,'c',src,rec,defaultFieldIds(src),make);const before=r.doc;let next=src.afterCreate(r.doc,r.id,rec,make);next=syncListProgress(before,next,make);
 assert.equal(noteTrait(next,'c','Watched'),null);
});

test('chapters: plain child bullets, added once', ()=>{
 let d=withNodes(empty(),[bullet('v',{text:'Talk'}),bullet('x',{parentId:'v',text:'My note'})]);
 const ch=chaptersFrom('0:00 Intro\n1:30 Setup\n5:00 Wrap up');
 let r=addChapters(d,'v',ch,make);assert.equal(r.added,3);
 assert.deepEqual(r.doc.tables.bullets.filter(x=>x.parentId==='v').map(x=>x.text),['My note','0:00 Intro','1:30 Setup','5:00 Wrap up']);
 assert.ok(!r.doc.tables.bullets.some(x=>/https?:/.test(x.text)),'no links in bullet text, so no extra players');
 assert.equal(addChapters(r.doc,'v',ch,make).added,0);
});

test('sources call the server, batch video lookups and never search for pasted links', async()=>{
 clearYoutubeCache();const calls=[];
 setYoutubeTransport(async path=>{calls.push(path);if(path.startsWith('/youtube/videos'))return {videos:new URLSearchParams(path.split('?')[1]).get('ids').split(',').map(id=>v(id,'T '+id,60))};
  if(path.startsWith('/youtube/playlist'))return {playlist:{...playlist([v('aaaaaaaaaaa','P1',60)]),thumbnail:''}};return {results:[{id:'aaaaaaaaaaa',title:'Found',channel:'C',published:'2024-02-02',thumbnail:''}]};});
 const [a,b]=await Promise.all([youtubeVideo('aaaaaaaaaaa'),youtubeVideo('bbbbbbbbbbb')]);assert.equal(a.title,'T aaaaaaaaaaa');assert.equal(b.title,'T bbbbbbbbbbb');
 assert.equal(calls.length,1,'one request for both');assert.match(calls[0],/ids=aaaaaaaaaaa,bbbbbbbbbbb/);
 const src=sourceById('youtube');assert.equal((await src.search('https://youtu.be/ccccccccccc')).length,1);assert.ok(!calls.some(c=>c.includes('/search')),'a link costs no search');
 assert.equal((await src.search('rust tutorial'))[0].title,'Found');assert.match(calls.at(-1),/\/youtube\/search\?type=video&q=rust%20tutorial/);
 const pl=sourceById('youtube-playlists');const rec=await pl.details('PLcourse123');assert.equal(rec.videos,'1');assert.equal(rec.url,'https://www.youtube.com/playlist?list=PLcourse123');
 let d=withNodes(empty(),[bullet('c',{text:'Courses #views #YouTubeSearch'})]);const r=createLookupNote(d,'c',pl,rec,defaultFieldIds(pl),make);d=pl.afterCreate(r.doc,r.id,rec,make);
 assert.equal(traitView(d,r.id).recipe,'video');assert.equal(noteTrait(d,r.id,'Watched'),'0/1');
 setYoutubeTransport(null);await assert.rejects(src.search('x y'),/Sign in/);
});

test('AI apps can create a YouTube collection with the video recipe', ()=>{
 const d=withNodes(empty(),[]),out=applyTool(d,'create_collection',{title:'Watch later',kind:'video',layout:'table'});
 const id=out.result.ids[0];assert.equal(traitView(out.doc,id).recipe,'video');
 const added=applyTool(out.doc,'add_collection_items',{collection_id:id,items:[{title:'Talk',traits:{Channel:'C',Minutes:'42',Status:'To watch',YouTube:'https://www.youtube.com/watch?v=aaaaaaaaaaa'}}]});
 const item=added.doc.tables.bullets.find(x=>x.parentId===id&&x.text==='Talk');assert.equal(noteTrait(added.doc,item.id,'Minutes'),'42');
});

test('an imported playlist lists as an item of its parent collection; plain sub-collections still do not', ()=>{
 let d=withNodes(empty(),[bullet('wl',{text:'Watch later #views'}),bullet('a',{parentId:'wl',text:'A video'}),bullet('pl',{parentId:'wl',text:'Course',position:1}),bullet('sub',{parentId:'wl',text:'Other #views',position:2})]);
 d=importPlaylist(d,'pl',playlist([v('aaaaaaaaaaa','One',60)]),make);
 assert.deepEqual(smartMembers(d,'wl').map(x=>x.id),['a','pl']);
});

test('playlist navigation follows bullet order and skips notes without videos',()=>{
 const doc={tables:{bullets:[
   bullet('p',{text:'Playlist #views'}),
   bullet('b',{parentId:'p',text:'Second',position:2}),
   bullet('x',{parentId:'p',text:'Notes',position:1}),
   bullet('a',{parentId:'p',text:'First',position:0}),
 ],media:[]},web:{}};
 const withVideos=setNoteTrait(setNoteTrait(doc,'a','YouTube','https://www.youtube.com/watch?v=aaaaaaaaaaa'),
  'b','YouTube','https://www.youtube.com/watch?v=bbbbbbbbbbb');
 const first=youtubeLessonNeighbors(withVideos,'a'),last=youtubeLessonNeighbors(withVideos,'b');
 assert.deepEqual([first.position,first.total,first.previous,first.next.id],[1,2,null,'b']);
 assert.deepEqual([last.position,last.previous.id,last.next],[2,'a',null]);
 assert.equal(youtubeLessonNeighbors(withVideos,'x'),null);
});
