// Lookup Wave 1 acceptance with mocked APIs: TV (TVmaze), books (Open Library), albums (MusicBrainz) and anime (AniList).
// Each collection updates its notes after review and adds a new one from search, with no key.
import {chromium} from '@playwright/test';import {build} from 'esbuild';import assert from 'node:assert/strict';
const url=process.env.LOOKUP_TEST_URL||'http://127.0.0.1:5219';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url))throw Error('Local guest testing only.');
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';import {setTraitView} from './src/traits-block.mjs';globalThis.fixture={data,bullet,setTraitView};",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;

const SHOWS={44933:{id:44933,name:'Severance',premiered:'2022-02-18',genres:['Drama','Mystery'],status:'Running',url:'https://www.tvmaze.com/shows/44933/severance',image:{medium:'https://static.tvmaze.com/s.jpg',original:'https://static.tvmaze.com/s.jpg'},rating:{average:8.4},webChannel:{name:'Apple TV'},_embedded:{seasons:[{episodeOrder:9},{episodeOrder:10}],crew:[{type:'Creator',person:{name:'Dan Erickson'}}]}},
 169:{id:169,name:'Breaking Bad',premiered:'2008-01-20',genres:['Drama','Crime'],status:'Ended',url:'https://www.tvmaze.com/shows/169/breaking-bad',image:{medium:'https://static.tvmaze.com/b.jpg',original:'https://static.tvmaze.com/b.jpg'},rating:{average:9.2},network:{name:'AMC'},_embedded:{seasons:[{episodeOrder:7},{episodeOrder:13}],crew:[{type:'Creator',person:{name:'Vince Gilligan'}}]}}};
const BOOKS=[{key:'/works/OL893414W',title:'Dune',author_name:['Frank Herbert'],first_publish_year:1965,cover_i:11481354,number_of_pages_median:604,subject:['Fiction','Science fiction']},
 {key:'/works/OL27448W',title:'The Hobbit',author_name:['J.R.R. Tolkien'],first_publish_year:1937,cover_i:6979861,number_of_pages_median:310,subject:['Fantasy','Accessible book']}];
const ALBUMS={'b1392450-e666-3926-a536-22c65f834433':{id:'b1392450-e666-3926-a536-22c65f834433',title:'OK Computer',score:100,'first-release-date':'1997-05-21','primary-type':'Album','artist-credit':[{name:'Radiohead'}],genres:[{name:'alternative rock',count:9}]},
 'f5093c06-23e3-404f-aeaa-40f72885ee3a':{id:'f5093c06-23e3-404f-aeaa-40f72885ee3a',title:'In Rainbows',score:100,'first-release-date':'2007-10-10','primary-type':'Album','artist-credit':[{name:'Radiohead'}],genres:[{name:'art rock',count:5}]}};
const ANIME=[{id:154587,title:{romaji:'Sousou no Frieren',english:'Frieren: Beyond Journey’s End',native:'葬送のフリーレン'},synonyms:[],startDate:{year:2023},coverImage:{large:'https://s4.anilist.co/f.jpg'},format:'TV',status:'FINISHED',episodes:28,genres:['Fantasy'],averageScore:90,popularity:5,siteUrl:'https://anilist.co/anime/154587',studios:{nodes:[{name:'MADHOUSE'}]},staff:{edges:[]}},
 {id:16498,title:{romaji:'Shingeki no Kyojin',english:'Attack on Titan',native:'進撃の巨人'},synonyms:[],startDate:{year:2013},coverImage:{large:'https://s4.anilist.co/a.jpg'},format:'TV',status:'FINISHED',episodes:25,genres:['Action'],averageScore:85,popularity:9,siteUrl:'https://anilist.co/anime/16498',studios:{nodes:[{name:'Wit Studio'}]},staff:{edges:[]}}];
const has=(q,t)=>t.toLowerCase().includes(String(q||'').toLowerCase());
async function mock(page){
 await page.route(/^https:\/\/(static\.tvmaze\.com|covers\.openlibrary\.org|coverartarchive\.org|s4\.anilist\.co)\//,r=>r.fulfill({status:404,body:''}));
 await page.route('https://api.tvmaze.com/**',r=>{const u=new URL(r.request().url());if(u.pathname==='/search/shows')return r.fulfill({json:Object.values(SHOWS).filter(s=>has(u.searchParams.get('q'),s.name)).map(show=>({score:1,show}))});return r.fulfill({json:SHOWS[u.pathname.split('/')[2]]});});
 await page.route('https://openlibrary.org/search.json**',r=>{const q=new URL(r.request().url()).searchParams.get('q')||'';const key=q.match(/key:"([^"]+)"/)?.[1];return r.fulfill({json:{docs:BOOKS.filter(b=>key?b.key===key:has(q,b.title))}});});
 await page.route('https://musicbrainz.org/ws/2/**',r=>{const u=new URL(r.request().url()),id=u.pathname.split('/')[4];if(id)return r.fulfill({json:ALBUMS[id]});const q=(u.searchParams.get('query')||'').match(/releasegroup:"([^"]+)"/)?.[1]||u.searchParams.get('query');return r.fulfill({json:{'release-groups':Object.values(ALBUMS).filter(a=>has(q,a.title)||has(a.title,q))}});});
 await page.route('https://graphql.anilist.co/**',r=>{const b=r.request().postDataJSON();if(b.variables.id)return r.fulfill({json:{data:{Media:ANIME.find(a=>a.id===b.variables.id)}}});return r.fulfill({json:{data:{Page:{media:ANIME.filter(a=>has(b.variables.q,a.title.english)||has(b.variables.q,a.title.romaji))}}}});});
}
const CASES=[
 {id:'tv',title:'Shows #TVSearch',item:'Severance',source:'TVmaze',nouns:'shows',noun:'show',add:'Add show',search:'Search shows',query:'Breaking',pick:'Add Breaking Bad 2008',expect:['Creator: Dan Erickson','Seasons: 2','TVmaze: https://www.tvmaze.com/shows/44933/severance','Breaking Bad','Network: AMC']},
 {id:'books',title:'Reading',recipe:'book',item:'Dune',source:'Open Library',nouns:'books',noun:'book',add:'Add book',search:'Search books',query:'Hobbit',pick:'Add The Hobbit 1937',expect:['Author: Frank Herbert','Pages: 604','Open Library: https://openlibrary.org/works/OL893414W','The Hobbit','Genre: Fantasy']},
 {id:'music',title:'Albums #MusicSearch',item:'OK Computer',source:'MusicBrainz',nouns:'albums',noun:'album',add:'Add album',search:'Search albums',query:'In Rainbows',pick:'Add In Rainbows 2007',expect:['Artist: Radiohead','Year: 1997','Cover: https://coverartarchive.org/release-group/b1392450-e666-3926-a536-22c65f834433/front-500','In Rainbows']},
 {id:'anime',title:'Watching #AnimeSearch',item:'Sousou no Frieren',source:'AniList',nouns:'anime',noun:'anime',add:'Add anime',search:'Search anime',query:'Titan',pick:'Add Attack on Titan 2013',expect:['Studio: MADHOUSE','Episodes: 28','AniList: https://anilist.co/anime/154587','Attack on Titan','Studio: Wit Studio']},
];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 for(const c of CASES){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});const page=await context.newPage();page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await mock(page);
  await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
  await page.evaluate(async c=>{const {data,bullet,setTraitView}=globalThis.fixture;let d=data.withNodes(data.empty(),[bullet(c.id,{text:c.title}),bullet(c.id+'-1',{parentId:c.id,text:c.item})]);
   // The books collection gets its kind from the Book shelf recipe instead of a tag.
   if(c.recipe)d=setTraitView(d,c.id,{recipe:c.recipe});await data.save(await data.load(),d,'isolated lookup fixture');},c);
  await page.reload();await page.locator('.outline-scroll').waitFor();
  await page.locator(`[data-node-id="${c.id}"] [aria-label="Zoom into bullet"]`).first().click();
  await page.getByRole('button',{name:'Update from '+c.source}).click();await page.getByRole('button',{name:`Check 1 ${c.noun}`}).click();
  await page.getByRole('button',{name:`Apply to 1 ${c.noun}`}).click();await page.getByText(`Updated 1 ${c.noun}`).waitFor();await page.keyboard.press('Escape');
  await page.getByRole('button',{name:c.add}).click();await page.getByLabel(c.search).fill(c.query);await page.getByRole('button',{name:c.pick}).click();await page.getByText('✓ Added').waitFor();
  assert.ok(await page.getByText(c.source).count(),'credit shown');
  // Without a TMDB key, TVmaze is the only TV source, so no source switch is shown.
  assert.equal(await page.locator('.movie-source').count(),0);await page.keyboard.press('Escape');
  await page.evaluate(fixture);const doc=await page.evaluate(async()=>globalThis.fixture.data.load());const texts=doc.tables.bullets.map(n=>n.text);
  for(const t of c.expect)assert.ok(texts.includes(t),`${c.id}: missing ${t}`);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no page overflow');assert.deepEqual(errors,[]);await context.close();
 }
 console.log(`Lookups ${mobile?'phone':'desktop'}: TV, books (recipe), albums and anime update and add without a key passed`);
}}finally{await browser.close();}
