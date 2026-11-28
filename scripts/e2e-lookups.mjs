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
const GAMES={hades:{id:274755,slug:'hades',name:'Hades',released:'2020-09-17',background_image:'https://media.rawg.io/h.jpg',added:9,metacritic:93,playtime:17,rating:4.4,parent_platforms:[{platform:{name:'PC'}},{platform:{name:'Nintendo'}}],genres:[{name:'Action'}],developers:[{name:'Supergiant Games'}],publishers:[{name:'Supergiant Games'}]},
 'portal-2':{id:4200,slug:'portal-2',name:'Portal 2',released:'2011-04-18',background_image:'https://media.rawg.io/p.jpg',added:9,metacritic:95,playtime:11,rating:4.6,parent_platforms:[{platform:{name:'PC'}}],genres:[{name:'Puzzle'}],developers:[{name:'Valve Software'}],publishers:[{name:'Valve'}]}};
const PODS=[{collectionId:152249110,collectionName:'Radiolab',artistName:'WNYC Studios',collectionViewUrl:'https://podcasts.apple.com/us/podcast/radiolab/id152249110?uo=4',feedUrl:'https://feeds.simplecast.com/EmVW7VGp',releaseDate:'2026-11-27T15:00:00Z',trackCount:877,artworkUrl100:'https://is1-ssl.mzstatic.com/100.jpg',artworkUrl600:'https://is1-ssl.mzstatic.com/600.jpg',genres:['Science','Podcasts']},
 {collectionId:1028908750,collectionName:'Hidden Brain',artistName:'Hidden Brain, Shankar Vedantam',collectionViewUrl:'https://podcasts.apple.com/us/podcast/hidden-brain/id1028908750?uo=4',feedUrl:'https://feeds.simplecast.com/kwWc0lhf',releaseDate:'2026-11-24T08:00:00Z',trackCount:450,artworkUrl100:'https://is1-ssl.mzstatic.com/hb.jpg',genres:['Social Sciences','Podcasts']}];
const PI=[{id:9,title:'Hidden Brain',author:'Shankar Vedantam',artwork:'https://pi.example/hb.jpg',url:'https://feeds.simplecast.com/kwWc0lhf',episodeCount:452,newestItemPubdate:1764000000,categories:{'1':'Science'}}];
const has=(q,t)=>t.toLowerCase().includes(String(q||'').toLowerCase());
async function mock(page){
 await page.route(/^https:\/\/(static\.tvmaze\.com|covers\.openlibrary\.org|coverartarchive\.org|s4\.anilist\.co|media\.rawg\.io|is1-ssl\.mzstatic\.com|pi\.example)\//,r=>r.fulfill({status:404,body:''}));
 await page.route('https://api.tvmaze.com/**',r=>{const u=new URL(r.request().url());if(u.pathname.endsWith('/episodes'))return r.fulfill({json:[{season:1,number:1,name:'Good News About Hell',airdate:'2022-02-18',type:'regular'},{season:1,number:2,name:'Half Loop',airdate:'2022-02-18',type:'regular'},{season:2,number:1,name:'Hello, Ms. Cobel',airdate:'2025-01-17',type:'regular'}]});if(u.pathname==='/search/shows')return r.fulfill({json:Object.values(SHOWS).filter(s=>has(u.searchParams.get('q'),s.name)).map(show=>({score:1,show}))});return r.fulfill({json:SHOWS[u.pathname.split('/')[2]]});});
 await page.route('https://openlibrary.org/search.json**',r=>{const q=new URL(r.request().url()).searchParams.get('q')||'';const key=q.match(/key:"([^"]+)"/)?.[1];return r.fulfill({json:{docs:BOOKS.filter(b=>key?b.key===key:has(q,b.title))}});});
 await page.route('https://musicbrainz.org/ws/2/**',r=>{const u=new URL(r.request().url()),id=u.pathname.split('/')[4];if(id)return r.fulfill({json:ALBUMS[id]});const q=(u.searchParams.get('query')||'').match(/releasegroup:"([^"]+)"/)?.[1]||u.searchParams.get('query');return r.fulfill({json:{'release-groups':Object.values(ALBUMS).filter(a=>has(q,a.title)||has(a.title,q))}});});
 await page.route('https://graphql.anilist.co/**',r=>{const b=r.request().postDataJSON();if(b.variables.id)return r.fulfill({json:{data:{Media:ANIME.find(a=>a.id===b.variables.id)}}});return r.fulfill({json:{data:{Page:{media:ANIME.filter(a=>has(b.variables.q,a.title.english)||has(b.variables.q,a.title.romaji))}}}});});
 await page.route('https://api.rawg.io/api/**',r=>{const u=new URL(r.request().url());if(u.searchParams.get('key')!=='rawg-test-key')return r.fulfill({status:401,json:{error:'bad key'}});
  if(u.pathname==='/api/games')return r.fulfill({json:{results:Object.values(GAMES).filter(g=>has(u.searchParams.get('search'),g.name))}});return r.fulfill({json:GAMES[u.pathname.split('/')[3]]});});
 await page.route('https://itunes.apple.com/**',r=>{const u=new URL(r.request().url());if(u.pathname==='/lookup')return r.fulfill({json:{results:PODS.filter(p=>String(p.collectionId)===u.searchParams.get('id'))}});return r.fulfill({json:{results:PODS.filter(p=>has(u.searchParams.get('term'),p.collectionName))}});});
 await page.route('https://api.podcastindex.org/**',r=>{const h=r.request().headers();if(h['x-auth-key']!=='pi-key'||!/^[0-9a-f]{40}$/.test(h.authorization||''))return r.fulfill({status:401,body:''});
  const u=new URL(r.request().url());if(u.pathname.endsWith('/byfeedid'))return r.fulfill({json:{feed:PI.find(f=>String(f.id)===u.searchParams.get('id'))}});return r.fulfill({json:{feeds:PI.filter(f=>has(u.searchParams.get('q'),f.title))}});});
}
const CASES=[
 {id:'tv',title:'Shows #TVSearch',item:'Severance',source:'TVmaze',nouns:'shows',noun:'show',add:'Add show',search:'Search shows',query:'Breaking',pick:'Add Breaking Bad 2008',lists:'Add the episode list as checkboxes, with a Watched count',expect:['Season 1','Season 2','Creator: Dan Erickson','Seasons: 2','TVmaze: https://www.tvmaze.com/shows/44933/severance','Breaking Bad','Network: AMC']},
 {id:'books',title:'Reading',recipe:'book',item:'Dune',source:'Open Library',nouns:'books',noun:'book',add:'Add book',search:'Search books',query:'Hobbit',pick:'Add The Hobbit 1937',expect:['Author: Frank Herbert','Pages: 604','Open Library: https://openlibrary.org/works/OL893414W','The Hobbit','Genre: Fantasy']},
 {id:'music',title:'Albums #MusicSearch',item:'OK Computer',source:'MusicBrainz',nouns:'albums',noun:'album',add:'Add album',search:'Search albums',query:'In Rainbows',pick:'Add In Rainbows 2007',expect:['Artist: Radiohead','Year: 1997','Cover: https://coverartarchive.org/release-group/b1392450-e666-3926-a536-22c65f834433/front-500','In Rainbows']},
 {id:'anime',title:'Watching #AnimeSearch',item:'Sousou no Frieren',source:'AniList',nouns:'anime',noun:'anime',add:'Add anime',search:'Search anime',query:'Titan',pick:'Add Attack on Titan 2013',expect:['Studio: MADHOUSE','Episodes: 28','AniList: https://anilist.co/anime/154587','Attack on Titan','Studio: Wit Studio']},
 {id:'games',title:'Backlog #GameSearch',item:'Portal 2',source:'RAWG',noun:'game',add:'Add game',search:'Search games',query:'Hades',pick:'Add Hades 2020',connect:{name:'RAWG',key:'rawg-test-key'},expect:['Developer: Valve Software','Metacritic: 95','Playtime: 11 hours','RAWG: https://rawg.io/games/portal-2','Hades','Platforms: PC, Nintendo']},
 {id:'pods',title:'Listening',recipe:'podcast',item:'Radiolab',source:'Apple Podcasts',noun:'podcast',add:'Add podcast',search:'Search podcasts',query:'Hidden',pick:'Add Hidden Brain',podcastIndex:true,expect:['Host: WNYC Studios','Episodes: 877','Apple Podcasts: https://podcasts.apple.com/us/podcast/radiolab/id152249110','Hidden Brain','Podcast Index: https://podcastindex.org/podcast/9']},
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
  const connectKey=async(name,key,secret)=>{await page.evaluate(()=>window.dispatchEvent(new CustomEvent('remo-open-settings',{detail:'connections'})));const row=page.getByRole('group',{name:name+' connection'});
   await page.getByLabel(name+' key',{exact:true}).fill(key);if(secret)await page.getByLabel(name+' secret',{exact:true}).fill(secret);await row.getByRole('button',{name:'Connect',exact:true}).click();await row.getByText(/Connected · remembered on this device/).waitFor();await page.keyboard.press('Escape');};
  if(c.connect)await connectKey(c.connect.name,c.connect.key);
  await page.locator(`[data-node-id="${c.id}"] [aria-label="Zoom into bullet"]`).first().click();
  await page.getByRole('button',{name:'Update from '+c.source}).click();if(c.lists)await page.getByLabel(c.lists).check();await page.getByRole('button',{name:`Check 1 ${c.noun}`}).click();
  await page.getByRole('button',{name:`Apply to 1 ${c.noun}`}).click();await page.getByText(`Updated 1 ${c.noun}`).waitFor();await page.keyboard.press('Escape');
  await page.getByRole('button',{name:c.add}).click();await page.getByLabel(c.search).fill(c.query);await page.getByRole('button',{name:c.pick}).click();await page.getByText('✓ Added').waitFor();
  assert.ok(await page.getByText(c.source).count(),'credit shown');
  // Without a TMDB key, TVmaze is the only TV source, so no source switch is shown.
  assert.equal(await page.locator('.movie-source').count(),0);await page.keyboard.press('Escape');
  // Podcast Index as a second source: key and secret in Settings, then a switch in the sheet; requests are signed.
  if(c.podcastIndex){await connectKey('Podcast Index','pi-key','pi-secret');
   await page.getByRole('button',{name:c.add}).click();await page.getByRole('group',{name:'Podcast source'}).getByRole('button',{name:'Podcast Index'}).click();
   await page.getByLabel(c.search).fill('Hidden');await page.getByRole('button',{name:'Remove Hidden Brain from the list'}).or(page.getByText('In list')).first().waitFor();
   await page.keyboard.press('Escape');await page.locator('[data-node-id="pods-1"]').waitFor().catch(()=>{});
   // Match the newly added note against Podcast Index.
   await page.evaluate(fixture);const added=await page.evaluate(async()=>{await new Promise(r=>setTimeout(r,50));return (await globalThis.fixture.data.load()).tables.bullets.find(n=>n.text==='Hidden Brain')?.id;});
   await page.locator(`[data-node-id="${added}"] [aria-label="Zoom into bullet"]`).first().click();await page.getByRole('button',{name:'Match on Podcast Index'}).click();
   await page.getByRole('button',{name:'Choose'}).first().click();await page.getByRole('button',{name:/^Apply \d+ changes?$/}).click();await page.getByRole('button',{name:'Match on Podcast Index'}).waitFor();}
  await page.evaluate(fixture);const doc=await page.evaluate(async()=>globalThis.fixture.data.load());const texts=doc.tables.bullets.map(n=>n.text);
  for(const t of c.expect)assert.ok(texts.includes(t),`${c.id}: missing ${t}`);
  // Ticking an episode in the outline updates Watched, and episodes stay off the Tasks page.
  if(c.lists){const season=doc.tables.bullets.find(b=>b.text==='Season 1'&&doc.tables.bullets.find(p=>p.id===b.parentId)?.text===c.item);assert.ok(texts.includes('Watched: 0/3'),'Watched starts at 0/3');
   await page.locator(`[data-node-id="${season.id}"] [aria-label="Zoom into bullet"]`).first().click();
   await page.getByLabel('Complete S1E1 · Good News About Hell · 18 Feb 2022').click();
      for(let i=0;;i++){if(await page.evaluate(async()=>(await globalThis.fixture.data.load()).tables.bullets.some(b=>b.text==='Watched: 1/3')))break;assert.ok(i<40,'Watched becomes 1/3');await page.waitForTimeout(250);}
   const open=await page.evaluate(async id=>{const b=(await globalThis.fixture.data.load()).tables.bullets,seasons=new Set(b.filter(x=>x.parentId===id&&/^Season/.test(x.text)).map(x=>x.id));return b.filter(x=>seasons.has(x.parentId)&&x.taskState==='TODO').length;},c.id+'-1');assert.equal(open,2);
   // The remembered toggle also gave the added show its list.
   assert.ok(await page.evaluate(async()=>(await globalThis.fixture.data.load()).tables.bullets.some(b=>b.text==='Watched: 0/3'&&true)));}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no page overflow');assert.deepEqual(errors,[]);await context.close();
 }
 console.log(`Lookups ${mobile?'phone':'desktop'}: TV (with episode list), books (recipe), albums, anime, games (RAWG key), podcasts (Apple, then Podcast Index) passed`);
}}finally{await browser.close();}
