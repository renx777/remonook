import test from 'node:test';import assert from 'node:assert/strict';
import {empty} from './.build/data.mjs';import {bullet} from '../src/domain.mjs';import {noteTrait} from '../src/traits-block.mjs';
import {sourceById,sourcesFor,kindFromTags,kindFromRecipe,lookupKind,planTraits,createLookupNote,savedLookupId} from '../src/lookup-sources.mjs';
import {bestMatch} from '../src/movie-search.mjs';
// Response shapes recorded from the live APIs (November 2026).
const LIVE={
 'api.tvmaze.com/search/shows':[{score:0.9,show:{id:44933,name:'Severance',premiered:'2022-02-18',image:{medium:'https://static.tvmaze.com/m.jpg',original:'https://static.tvmaze.com/o.jpg'}}}],
 'api.tvmaze.com/shows/44933':{id:44933,name:'Severance',premiered:'2022-02-18',genres:['Drama','Science-Fiction','Mystery'],status:'Running',url:'https://www.tvmaze.com/shows/44933/severance',image:{original:'https://static.tvmaze.com/o.jpg'},rating:{average:7.7},network:null,webChannel:{name:'Apple TV'},_embedded:{seasons:[{episodeOrder:9},{episodeOrder:10}],crew:[{type:'Creator',person:{name:'Dan Erickson'}},{type:'Producer',person:{name:'X'}}]}},
 'openlibrary.org/search.json':{docs:[{key:'/works/OL893414W',title:'Dune',author_name:['Frank Herbert'],first_publish_year:1965,cover_i:11481354,number_of_pages_median:604,subject:['Dune (Imaginary place)','Fiction','Science fiction','Ecology'],edition_count:120}]},
 'musicbrainz.org/ws/2/release-group/':{'release-groups':[{id:'b1392450-e666-3926-a536-22c65f834433',title:'OK Computer',score:100,'first-release-date':'1997-05-21','primary-type':'Album','artist-credit':[{name:'Radiohead'}]}]},
 'musicbrainz.org/ws/2/release-group/b1392450-e666-3926-a536-22c65f834433':{id:'b1392450-e666-3926-a536-22c65f834433',title:'OK Computer','first-release-date':'1997-05-21','primary-type':'Album','artist-credit':[{name:'Radiohead',joinphrase:''}],genres:[{name:'art rock',count:15},{name:'alternative rock',count:28},{name:'britpop',count:1}]},
};
const anilistMedia={id:154587,title:{romaji:'Sousou no Frieren',english:'Frieren: Beyond Journey’s End',native:'葬送のフリーレン'},synonyms:[],startDate:{year:2023},coverImage:{large:'https://s4.anilist.co/l.jpg',extraLarge:'https://s4.anilist.co/xl.jpg'},format:'TV',status:'FINISHED',episodes:28,genres:['Adventure','Drama','Fantasy'],averageScore:90,popularity:503032,siteUrl:'https://anilist.co/anime/154587',studios:{nodes:[{name:'MADHOUSE'}]},staff:{edges:[]}};
async function withFetch(fn,run){const original=globalThis.fetch,seen=[];globalThis.fetch=async(u,o)=>{seen.push([String(u),o]);return fn(new URL(String(u)),o);};try{return await run(seen);}finally{globalThis.fetch=original;}}
const json=v=>Response.json(v);

test('kinds come from tags or the collection recipe',()=>{
 assert.equal(kindFromTags('Shows #TVSearch'),'tv');assert.equal(kindFromTags('Shelf #booksearch'),'book');assert.equal(kindFromTags('#MusicSearch'),'album');
 assert.equal(kindFromTags('#AnimeSearch now'),'anime');assert.equal(kindFromTags('#MangaSearch'),'manga');assert.equal(kindFromTags('#TVSearching'),null);
 assert.equal(kindFromRecipe('book'),'book');assert.equal(kindFromRecipe('project'),null);
 const d=empty();d.tables.bullets=[bullet('m',{text:'Movies #MovieSearch'})];assert.equal(lookupKind(d,'m',''),'movie');
 assert.deepEqual(sourcesFor('tv').map(s=>s.id),['tmdb-tv','tvmaze']);
});

test('TVmaze: search and details map to show Traits without a key',async()=>{
 const tv=sourceById('tvmaze');
 await withFetch(u=>json(u.pathname==='/search/shows'?LIVE['api.tvmaze.com/search/shows']:LIVE['api.tvmaze.com/shows/44933']),async seen=>{
  const [r]=await tv.search('severance','');assert.deepEqual([r.id,r.title,r.year],['44933','Severance','2022']);
  const d=await tv.details('44933');assert.equal(d.creator,'Dan Erickson');assert.equal(d.network,'Apple TV');assert.equal(d.seasons,'2');assert.equal(d.episodes,'19');assert.equal(d.rating,'7.7');
  assert.ok(seen.every(([,o])=>o.credentials==='omit'&&o.referrerPolicy==='no-referrer'));
 });
});

test('Open Library: details reuse search by work key; subjects skip place names',async()=>{
 const ol=sourceById('openlibrary');
 await withFetch(()=>json(LIVE['openlibrary.org/search.json']),async seen=>{
  const d=await ol.details('OL893414W');assert.deepEqual([d.title,d.author,d.year,d.pages],['Dune','Frank Herbert','1965','604']);
  assert.equal(d.genres,'Fiction, Science fiction, Ecology');assert.equal(d.poster,'https://covers.openlibrary.org/b/id/11481354-L.jpg');
  assert.match(seen[0][0],/q=key%3A%22%2Fworks%2FOL893414W%22/);
 });
});

test('MusicBrainz: busy replies are retried, covers come from the Cover Art Archive',async()=>{
 const mb=sourceById('musicbrainz');let busy=1;
 await withFetch(u=>{if(busy-->0)return new Response('{"error":"busy"}',{status:503});return json(u.pathname.endsWith('/release-group/')?LIVE['musicbrainz.org/ws/2/release-group/']:LIVE['musicbrainz.org/ws/2/release-group/b1392450-e666-3926-a536-22c65f834433']);},async seen=>{
  const [r]=await mb.search('OK Computer','');assert.equal(r.subtitle,'Radiohead · Album');assert.equal(seen.length,2,'retried once after 503');
  const d=await mb.details(r.id);assert.equal(d.genres,'alternative rock, art rock, britpop');assert.equal(d.poster,'https://coverartarchive.org/release-group/'+r.id+'/front-500');
 });
});

test('AniList: GraphQL search, alternate titles match the romaji a note may use',async()=>{
 const al=sourceById('anilist-anime');
 await withFetch((u,o)=>{const b=JSON.parse(o.body);assert.equal(o.method,'POST');return json(b.variables.id?{data:{Media:anilistMedia}}:{data:{Page:{media:[anilistMedia]}}});},async()=>{
  const res=await al.search('frieren','');assert.equal(res[0].subtitle,'TV · MADHOUSE');
  assert.equal(bestMatch(res,{title:'Sousou no Frieren',year:''}).match.id,'154587','romaji title matches');
  const d=await al.details('154587');assert.equal(d.rating,'9');assert.equal(d.studio,'MADHOUSE');assert.equal(d.status,'Finished');
 });
});

test('plan, create and saved id work the same for every source',()=>{
 const tv=sourceById('tvmaze'),d=empty();d.tables.bullets=[bullet('s',{text:'Shows #TVSearch'}),bullet('a',{parentId:'s',text:'Severance'})];
 const rec={id:'44933',title:'Severance',year:'2022',poster:'https://static.tvmaze.com/o.jpg',creator:'Dan Erickson',network:'Apple TV',genres:'Drama',seasons:'2',episodes:'19',status:'Running',rating:'7.7',url:'https://www.tvmaze.com/shows/44933/severance'};
 const plan=planTraits(d,'a',tv,rec);assert.deepEqual(plan.map(c=>c.key),['Cover','Year','Creator','Network','Genre','Seasons','Episodes','Status','TVmaze rating','TVmaze']);
 const only=planTraits(d,'a',tv,rec,['year','seasons']);assert.deepEqual(only.map(c=>c.key),['Year','Seasons']);
 let n=0;const c=createLookupNote(d,'s',tv,rec,undefined,()=>'n'+(n++));assert.equal(c.doc.tables.bullets.find(b=>b.id===c.id).text,'Severance');
 assert.equal(noteTrait(c.doc,c.id,'Seasons'),'2');assert.equal(savedLookupId(c.doc,c.id,tv),'44933');
});
