import test from 'node:test';
import assert from 'node:assert/strict';
import {youtubeRoute,isoSeconds,SEARCH_DAILY} from '../cloud/youtube.mjs';
import {route} from '../cloud/worker.mjs';

const KEY='test-key-not-real';
function r2(){const m=new Map();return {map:m,async get(k){return m.has(k)?{text:async()=>m.get(k)}:null;},async put(k,v){m.set(k,typeof v==='string'?v:String(v));}};}
const video=(id,extra={})=>({id,snippet:{title:'Video '+id,channelTitle:'Channel',channelId:'UC1',publishedAt:'2025-03-04T10:00:00Z',description:'0:00 Intro\n1:30 Setup\n5:00 Wrap up',thumbnails:{high:{url:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}},liveBroadcastContent:'none'},contentDetails:{duration:'PT12M30S'},...extra});
function upstream(handler){const calls=[];const fetch=async u=>{const url=new URL(u);calls.push(url);const [status,body]=handler(url);return new Response(JSON.stringify(body),{status});};return {fetch,calls};}
const env=()=>({YOUTUBE_API_KEY:KEY,FILES:r2()});
const get=(path)=>new Request('https://sync.test'+path);
const body=async p=>{try{return {status:200,body:await (await p).json()};}catch(e){return {status:e.status,error:e.message};}};

test('ISO durations', ()=>{assert.equal(isoSeconds('PT12M30S'),750);assert.equal(isoSeconds('PT1H2M15S'),3735);assert.equal(isoSeconds('P1DT1S'),86401);assert.equal(isoSeconds('P0D'),0);assert.equal(isoSeconds('bad'),0);});

test('videos: normalised, cached, and the key never leaves the server', async()=>{
 const e=env(),{fetch,calls}=upstream(u=>[200,{items:u.searchParams.get('id').split(',').map(id=>video(id))}]);
 const r=await body(youtubeRoute(get('/youtube/videos?ids=dQw4w9WgXcQ,aaaaaaaaaaa'),e,'u1',{fetch}));
 assert.equal(r.status,200);assert.equal(r.body.videos.length,2);
 assert.deepEqual({...r.body.videos[0],description:undefined},{id:'dQw4w9WgXcQ',title:'Video dQw4w9WgXcQ',channel:'Channel',channelId:'UC1',published:'2025-03-04',durationSeconds:750,thumbnail:'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',description:undefined,live:false});
 assert.equal(calls[0].searchParams.get('key'),KEY);assert.ok(!JSON.stringify(r.body).includes(KEY));
 await body(youtubeRoute(get('/youtube/videos?ids=aaaaaaaaaaa,dQw4w9WgXcQ'),e,'u2',{fetch}));
 assert.equal(calls.length,1,'the same ids in another order are a cache hit');
 assert.ok([...e.FILES.map.keys()].every(k=>!k.includes(KEY))&&[...e.FILES.map.values()].every(v=>!v.includes(KEY)));
});

test('input is validated and a missing key is reported', async()=>{
 const {fetch,calls}=upstream(()=>[200,{items:[]}]);
 assert.equal((await body(youtubeRoute(get('/youtube/videos?ids=bad'),env(),'u',{fetch}))).status,400);
 assert.equal((await body(youtubeRoute(get('/youtube/videos?ids='+Array(51).fill('aaaaaaaaaaa').map((x,i)=>x.slice(0,9)+String(i).padStart(2,'0')).join(',')),env(),'u',{fetch}))).status,400);
 assert.equal((await body(youtubeRoute(get('/youtube/playlist?id=x'),env(),'u',{fetch}))).status,400);
 assert.equal((await body(youtubeRoute(get('/youtube/search?q='),env(),'u',{fetch}))).status,400);
 assert.equal((await body(youtubeRoute(new Request('https://sync.test/youtube/videos?ids=aaaaaaaaaaa',{method:'POST'}),env(),'u',{fetch}))).status,405);
 assert.equal((await body(youtubeRoute(get('/youtube/videos?ids=aaaaaaaaaaa'),{FILES:r2()},'u',{fetch}))).status,503);
 assert.equal(calls.length,0);
});

test('quota exhaustion becomes 429 and pauses upstream calls', async()=>{
 const e=env(),{fetch,calls}=upstream(()=>[403,{error:{message:'quota',errors:[{reason:'quotaExceeded'}]}}]);
 const r=await body(youtubeRoute(get('/youtube/videos?ids=aaaaaaaaaaa'),e,'u',{fetch},1000));
 assert.equal(r.status,429);assert.match(r.error,/daily limit/);
 assert.equal((await body(youtubeRoute(get('/youtube/videos?ids=bbbbbbbbbbb'),e,'u',{fetch},2000))).status,429);
 assert.equal(calls.length,1,'no second upstream call while paused');
});

test('playlist: pages, durations, private videos skipped, cap respected', async()=>{
 const e=env(),{fetch,calls}=upstream(u=>{
  if(u.pathname.endsWith('/playlists'))return [200,{items:[{snippet:{title:'Course',channelTitle:'Teacher',thumbnails:{}},contentDetails:{itemCount:3}}]}];
  if(u.pathname.endsWith('/playlistItems'))return u.searchParams.get('pageToken')?[200,{items:[{snippet:{title:'Part 3'},contentDetails:{videoId:'ccccccccccc'}}]}]:[200,{nextPageToken:'p2',items:[{snippet:{title:'Part 1'},contentDetails:{videoId:'aaaaaaaaaaa'}},{snippet:{title:'Private video'},contentDetails:{videoId:'bbbbbbbbbbb'}}]}];
  return [200,{items:u.searchParams.get('id').split(',').map(id=>video(id))}];});
 const r=await body(youtubeRoute(get('/youtube/playlist?id=PLabcdefghij'),e,'u',{fetch}));
 assert.equal(r.status,200);assert.equal(r.body.playlist.title,'Course');
 assert.deepEqual(r.body.playlist.items.map(x=>[x.id,x.title,x.durationSeconds,x.position]),[['aaaaaaaaaaa','Part 1',750,0],['ccccccccccc','Part 3',750,1]]);
 assert.equal(calls.length,4);
});

test('search: cached per query, with a per-account daily allowance', async()=>{
 const e=env(),{fetch,calls}=upstream(u=>[200,{items:[{id:{videoId:'aaaaaaaaaaa'},snippet:{title:'Hit '+u.searchParams.get('q'),channelTitle:'C',publishedAt:'2024-01-01T00:00:00Z',thumbnails:{}}}]}]);
 const r=await body(youtubeRoute(get('/youtube/search?q=Rust'),e,'u',{fetch}));
 assert.deepEqual(r.body.results[0],{id:'aaaaaaaaaaa',kind:'video',title:'Hit Rust',channel:'C',published:'2024-01-01',thumbnail:''});
 await body(youtubeRoute(get('/youtube/search?q=rust'),e,'u',{fetch}));assert.equal(calls.length,1,'case-insensitive cache hit, not counted');
 for(let i=1;i<SEARCH_DAILY;i++)assert.equal((await body(youtubeRoute(get('/youtube/search?q=q'+i),e,'u',{fetch}))).status,200);
 const over=await body(youtubeRoute(get('/youtube/search?q=one+more'),e,'u',{fetch}));assert.equal(over.status,429);assert.match(over.error,/searches/);
 assert.equal((await body(youtubeRoute(get('/youtube/search?q=one+more'),e,'other',{fetch}))).status,200,'other accounts keep their allowance');
});

test('worker: /youtube needs sign-in and health reports the key', async()=>{
 const h=await (await route(get('/health'),{YOUTUBE_API_KEY:KEY})).json();assert.equal(h.youtube,true);
 const h2=await (await route(get('/health'),{})).json();assert.equal(h2.youtube,false);
 await assert.rejects(route(get('/youtube/videos?ids=aaaaaaaaaaa'),{YOUTUBE_API_KEY:KEY}),e=>e.status===401);
});
