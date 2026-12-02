// Lookup sources: one small description per database, so every content type shares the same
// Add / Update / Match screens, key handling, matching and review (see docs/LOOKUP.md).
// A source: {id, name, kind, key (connection it needs, or null), credit, idTrait, link(id), idFromLink(v),
//            search(query, year, key, signal) -> results, details(id, key, signal) -> record, fields}.
// A field: {id, trait, label, prop}. Preferences store field ids, so they carry across sources.
import {noteTrait,setNoteTrait,newCollectionItem,isTraitsBlock,traitView,setTraitView,addTraitTab,switchTraitTab,parseTraitRow} from './traits-block.mjs';
import {setBulletView} from './bullet-views.mjs';
import {bullet,uuid} from './domain.mjs';
import {youtubeRef,youtubeGet,youtubeVideo,videoRecordToLookup,videoLink,playlistLink,formatLength,formatMinutes,chaptersFrom} from './youtube.mjs';
import {recountStatus} from './lookup-progress.mjs';
import {testGeminiKey} from './gemini.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {getJson,searchMovies,movieDetails,movieSearchEnabled,testMovieKey} from './movie-search.mjs';

export const KINDS={
 movie:{noun:'movie',nouns:'movies',add:'Add movie',tag:'moviesearch',recipe:'movie',placeholder:'Title, e.g. Alien'},
 tv:{noun:'show',nouns:'shows',add:'Add show',tag:'tvsearch',recipe:'tv',placeholder:'Title, e.g. Severance'},
 book:{noun:'book',nouns:'books',add:'Add book',tag:'booksearch',recipe:'book',placeholder:'Title or author, e.g. Dune'},
 album:{noun:'album',nouns:'albums',add:'Add album',tag:'musicsearch',recipe:'album',placeholder:'Album, e.g. OK Computer'},
 anime:{noun:'anime',nouns:'anime',add:'Add anime',tag:'animesearch',recipe:'anime',placeholder:'Title, e.g. Frieren'},
 manga:{noun:'manga',nouns:'manga',add:'Add manga',tag:'mangasearch',recipe:'manga',placeholder:'Title, e.g. Berserk'},
 game:{noun:'game',nouns:'games',add:'Add game',tag:'gamesearch',recipe:'game',placeholder:'Title, e.g. Hades'},
 podcast:{noun:'podcast',nouns:'podcasts',add:'Add podcast',tag:'podcastsearch',recipe:'podcast',placeholder:'Name, e.g. Radiolab'},
 video:{noun:'video',nouns:'videos',add:'Add video',tag:'youtubesearch',recipe:'video',placeholder:'Paste a YouTube link, or search and press Enter'},
};
/** Which lookup a note's text turns on: #MovieSearch, #TVSearch, #BookSearch, #MusicSearch, #AnimeSearch or #MangaSearch. */
export function kindFromTags(text){const t=String(text||'').toLowerCase();for(const [kind,k] of Object.entries(KINDS))if(new RegExp(`(?:^|\\s)#${k.tag}(?=$|\\s|[.,!?])`).test(t))return kind;return null;}
export const kindFromRecipe=r=>Object.entries(KINDS).find(([,k])=>k.recipe===r)?.[0]||null;

// Polite pacing per host: Open Library and MusicBrainz ask for about one request a second.
const lanes=new Map();
function paced(host,gap){const prev=lanes.get(host)||Promise.resolve();let release;const next=new Promise(r=>release=r);lanes.set(host,prev.then(()=>next));return prev.then(()=>()=>setTimeout(release,gap));}
async function getPublic(url,{signal,gap=0,retries=2,method='GET',body,headers={},keyed=''}={}){
 const u=new URL(url);let done=gap?await paced(u.host,gap):()=>{};
 try{
  for(let attempt=0;;attempt++){
   let r;try{r=await fetch(u,{signal,method,body,redirect:'follow',credentials:'omit',referrerPolicy:'no-referrer',headers:{...(body?{'content-type':'application/json'}:{}),accept:'application/json',...headers}});}
   catch(e){if(e.name==='AbortError')throw e;throw Error('Could not reach '+u.host+'. Check your connection.');}
   if((r.status===503||r.status===429)&&attempt<retries){await new Promise(res=>setTimeout(res,1200*(attempt+1)));continue;}
   // Keyed sources: a refused key stops an update run (the review screen looks for "rejected").
   if(keyed&&(r.status===401||r.status===403))throw Error(keyed+' rejected the key. Check it in Settings → Connections.');
   if(!r.ok)throw Error(r.status===404?'Not found.':r.status===429||r.status===503?u.host+' is busy. Try again in a minute.':u.host+' request failed.');
   return await r.json();
  }
 }finally{done();}
}
const s=v=>typeof v==='string'?v.trim():'';
const year=v=>s(v).slice(0,4).match(/^\d{4}$/)?s(v).slice(0,4):'';
const list=(a,n=3)=>(Array.isArray(a)?a:[]).filter(Boolean).slice(0,n).join(', ');
const F=(id,trait,label=trait)=>({id,trait,label,prop:id});

// ── Movies: the existing TMDB/OMDb code, described as sources ──
const MOVIE_FIELDS=(p)=>[F('poster','Cover','Poster image'),F('year','Year'),F('director','Director'),F('genres','Genre','Genres'),F('runtime','Runtime'),F('rating',p==='omdb'?'IMDb rating':'TMDB rating','Provider rating'),F('url',p==='omdb'?'IMDb':'TMDB','Link to the page')];
const tmdbMovie={id:'tmdb',name:'TMDB',kind:'movie',key:'tmdb',idTrait:'TMDB',credit:'Data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.',
 link:id=>'https://www.themoviedb.org/movie/'+id,idFromLink:v=>v.match(/themoviedb\.org\/movie\/(\d+)/)?.[1]||'',
 search:(q,y,key,signal)=>searchMovies('tmdb',key,q,y,signal),details:(id,key,signal)=>movieDetails('tmdb',key,id,signal),fields:MOVIE_FIELDS('tmdb')};
const omdbMovie={...tmdbMovie,id:'omdb',name:'OMDb',key:'omdb',idTrait:'IMDb',credit:'Data from the OMDb API (IMDb data).',
 link:id=>'https://www.imdb.com/title/'+id+'/',idFromLink:v=>v.match(/(tt\d{5,})/)?.[1]||'',
 search:(q,y,key,signal)=>searchMovies('omdb',key,q,y,signal),details:(id,key,signal)=>movieDetails('omdb',key,id,signal),fields:MOVIE_FIELDS('omdb')};

// ── TV: TMDB (same key as movies) and TVmaze (no key) ──
const tmdbImg=p=>/^\/[\w.-]+$/.test(p||'')?'https://image.tmdb.org/t/p/w500'+p:'';
const tmdbTv={id:'tmdb-tv',name:'TMDB',kind:'tv',key:'tmdb',idTrait:'TMDB',credit:tmdbMovie.credit,
 link:id=>'https://www.themoviedb.org/tv/'+id,idFromLink:v=>v.match(/themoviedb\.org\/tv\/(\d+)/)?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const u=new URL('https://api.themoviedb.org/3/search/tv');u.searchParams.set('query',q);if(y)u.searchParams.set('first_air_date_year',y);
  const d=await getJson(u,'tmdb',key,signal);return (d.results||[]).slice(0,10).map(m=>({id:String(m.id),title:s(m.name),altTitles:[s(m.original_name)],year:year(m.first_air_date),poster:tmdbImg(m.poster_path),popularity:Number(m.popularity)||0}));},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not a TMDB show id.');const m=await getJson(new URL('https://api.themoviedb.org/3/tv/'+id),'tmdb',key,signal);
  return {id:String(m.id),title:s(m.name),year:year(m.first_air_date),poster:tmdbImg(m.poster_path),creator:list((m.created_by||[]).map(c=>c.name),2),network:list((m.networks||[]).map(n=>n.name),2),genres:list((m.genres||[]).map(g=>g.name)),
   seasons:m.number_of_seasons?String(m.number_of_seasons):'',episodes:m.number_of_episodes?String(m.number_of_episodes):'',status:s(m.status),rating:m.vote_count?String(Math.round(m.vote_average*10)/10):'',url:'https://www.themoviedb.org/tv/'+m.id};},
 fields:[F('poster','Cover','Poster image'),F('year','Year'),F('creator','Creator'),F('network','Network'),F('genres','Genre','Genres'),F('seasons','Seasons'),F('episodes','Episodes'),F('status','Status','Show status'),F('rating','TMDB rating','Provider rating'),F('url','TMDB','Link to the page')]};
const tvmaze={id:'tvmaze',name:'TVmaze',kind:'tv',key:null,idTrait:'TVmaze',credit:'Data from TVmaze (CC BY-SA).',
 link:id=>'https://www.tvmaze.com/shows/'+id,idFromLink:v=>v.match(/tvmaze\.com\/shows\/(\d+)/)?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q),{signal});
  return (Array.isArray(d)?d:[]).slice(0,10).map(({score,show:m})=>({id:String(m.id),title:s(m.name),year:year(m.premiered),poster:s(m.image?.medium),popularity:Number(score)||0}));},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not a TVmaze show id.');const m=await getPublic(`https://api.tvmaze.com/shows/${id}?embed[]=seasons&embed[]=crew`,{signal});const e=m._embedded||{};
  return {id:String(m.id),title:s(m.name),year:year(m.premiered),poster:s(m.image?.original||m.image?.medium),creator:list((e.crew||[]).filter(c=>c.type==='Creator').map(c=>c.person?.name),2),network:s(m.network?.name||m.webChannel?.name),genres:list(m.genres),
   seasons:e.seasons?.length?String(e.seasons.length):'',episodes:(e.seasons||[]).reduce((n,x)=>n+(Number(x.episodeOrder)||0),0)?String((e.seasons||[]).reduce((n,x)=>n+(Number(x.episodeOrder)||0),0)):'',status:s(m.status),rating:m.rating?.average?String(m.rating.average):'',url:s(m.url)||'https://www.tvmaze.com/shows/'+m.id};},
 fields:[F('poster','Cover','Poster image'),F('year','Year'),F('creator','Creator'),F('network','Network'),F('genres','Genre','Genres'),F('seasons','Seasons'),F('episodes','Episodes'),F('status','Status','Show status'),F('rating','TVmaze rating','Provider rating'),F('url','TVmaze','Link to the page')]};

// ── Books: Open Library (no key) ──
const olCover=(id,size='L')=>id?`https://covers.openlibrary.org/b/id/${id}-${size}.jpg`:'';
const OL_FIELDS='key,title,subtitle,author_name,first_publish_year,cover_i,number_of_pages_median,subject,edition_count';
const olRecord=d=>({id:s(d.key).replace('/works/',''),title:s(d.title),year:d.first_publish_year?String(d.first_publish_year):'',poster:olCover(d.cover_i),author:list(d.author_name,2),pages:d.number_of_pages_median?String(d.number_of_pages_median):'',
 // Open Library subjects include library bookkeeping ("Accessible book", "New York Times reviewed"); keep real topics.
 genres:list((d.subject||[]).filter(x=>!/[()]/.test(x)&&x.length<30&&!/^(accessible book|protected daisy|in library|lending library|large type books|open library staff picks|new york times|nyt:|reading level|long now|overdrive|internet archive wishlist|fiction, general)/i.test(x))),url:'https://openlibrary.org'+s(d.key)});
const openLibrary={id:'openlibrary',name:'Open Library',kind:'book',key:null,idTrait:'Open Library',credit:'Data and covers from Open Library (Internet Archive).',
 link:id=>'https://openlibrary.org/works/'+id,idFromLink:v=>v.match(/openlibrary\.org\/works\/(OL\d+W)/)?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=${OL_FIELDS}&limit=10`,{signal,gap:1000});
  return (d.docs||[]).map(x=>{const r=olRecord(x);return {id:r.id,title:r.title,year:r.year,poster:olCover(x.cover_i,'M'),subtitle:r.author,popularity:Number(x.edition_count)||0};});},
 async details(id,key,signal){if(!/^OL\d+W$/.test(id))throw Error('Not an Open Library work id.');const d=await getPublic(`https://openlibrary.org/search.json?q=${encodeURIComponent(`key:"/works/${id}"`)}&fields=${OL_FIELDS}&limit=1`,{signal,gap:1000});
  if(!d.docs?.length)throw Error('That book was not found.');return olRecord(d.docs[0]);},
 fields:[F('poster','Cover','Cover image'),F('author','Author'),F('year','Year','First published'),F('pages','Pages'),F('genres','Genre','Subjects'),F('url','Open Library','Link to the page')]};

// ── Music: MusicBrainz + Cover Art Archive (no key) ──
const mbQuery=q=>q.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g,' ').replace(/\s+/g,' ').trim();
const credit=a=>(a||[]).map(c=>(c.name||c.artist?.name||'')+(c.joinphrase||'')).join('').trim();
const musicBrainz={id:'musicbrainz',name:'MusicBrainz',kind:'album',key:null,idTrait:'MusicBrainz',credit:'Data from MusicBrainz; covers from the Cover Art Archive.',
 link:id=>'https://musicbrainz.org/release-group/'+id,idFromLink:v=>v.match(/musicbrainz\.org\/release-group\/([0-9a-f-]{36})/)?.[1]||'',
 async search(q,y,key,signal){const t=mbQuery(q);if(!t)return [];const d=await getPublic(`https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(t)}&fmt=json&limit=10`,{signal,gap:1100,retries:3});
  return (d['release-groups']||[]).map(g=>({id:g.id,title:s(g.title),year:year(g['first-release-date']),poster:`https://coverartarchive.org/release-group/${g.id}/front-250`,subtitle:[credit(g['artist-credit']),s(g['primary-type'])].filter(Boolean).join(' · '),popularity:Number(g.score)||0}));},
 async details(id,key,signal){if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Not a MusicBrainz id.');const g=await getPublic(`https://musicbrainz.org/ws/2/release-group/${id}?inc=artist-credits+genres&fmt=json`,{signal,gap:1100,retries:3});
  return {id:g.id,title:s(g.title),year:year(g['first-release-date']),poster:`https://coverartarchive.org/release-group/${g.id}/front-500`,artist:credit(g['artist-credit']),type:s(g['primary-type']),
   genres:list([...(g.genres||[])].sort((a,b)=>(b.count||0)-(a.count||0)).map(x=>x.name)),url:'https://musicbrainz.org/release-group/'+g.id};},
 fields:[F('poster','Cover','Cover art'),F('artist','Artist'),F('year','Year','Release year'),F('type','Type','Album, EP or single'),F('genres','Genre','Genres'),F('url','MusicBrainz','Link to the page')]};

// ── Anime and manga: AniList (no key) ──
const AL_MEDIA='id title{romaji english native} synonyms startDate{year} coverImage{large extraLarge} format status episodes chapters volumes genres averageScore popularity siteUrl studios(isMain:true){nodes{name}} staff(perPage:4,sort:RELEVANCE){edges{role node{name{full}}}}';
const alRecord=m=>({id:String(m.id),title:s(m.title?.english)||s(m.title?.romaji),altTitles:[s(m.title?.romaji),s(m.title?.native),...(m.synonyms||[])].filter(Boolean),year:m.startDate?.year?String(m.startDate.year):'',poster:s(m.coverImage?.extraLarge||m.coverImage?.large),
 studio:list((m.studios?.nodes||[]).map(n=>n.name),2),author:list((m.staff?.edges||[]).filter(e=>/story|art|original/i.test(e.role||'')).map(e=>e.node?.name?.full),2),format:s(m.format).replace(/_/g,' ').split(' ').map(w=>w.length<=3?w:w[0]+w.slice(1).toLowerCase()).join(' '),
 episodes:m.episodes?String(m.episodes):'',chapters:m.chapters?String(m.chapters):'',volumes:m.volumes?String(m.volumes):'',genres:list(m.genres),status:s(m.status).replace(/_/g,' ').toLowerCase().replace(/^\w/,c=>c.toUpperCase()),
 rating:m.averageScore?String(m.averageScore/10):'',url:s(m.siteUrl),popularity:Number(m.popularity)||0});
const anilist=(kind)=>({id:'anilist-'+kind,name:'AniList',kind,key:null,idTrait:'AniList',credit:'Data from AniList.',
 ...(kind==='anime'?{episodes:(id,key,signal)=>animeEpisodes(id,key,signal)}:{}),
 link:id=>`https://anilist.co/${kind}/${id}`,idFromLink:v=>v.match(new RegExp(`anilist\\.co/${kind}/(\\d+)`))?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic('https://graphql.anilist.co',{signal,method:'POST',body:JSON.stringify({query:`query($q:String,$t:MediaType){Page(perPage:10){media(search:$q,type:$t,sort:SEARCH_MATCH){${AL_MEDIA}}}}`,variables:{q,t:kind.toUpperCase()}})});
  return (d.data?.Page?.media||[]).map(m=>{const r=alRecord(m);return {id:r.id,title:r.title,altTitles:r.altTitles,year:r.year,poster:s(m.coverImage?.large),subtitle:[r.format,kind==='anime'?r.studio:r.author].filter(Boolean).join(' · '),popularity:r.popularity};});},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not an AniList id.');const d=await getPublic('https://graphql.anilist.co',{signal,method:'POST',body:JSON.stringify({query:`query($id:Int){Media(id:$id){${AL_MEDIA}}}`,variables:{id:Number(id)}})});
  if(!d.data?.Media)throw Error('Not found on AniList.');return alRecord(d.data.Media);},
 fields:kind==='anime'?[F('poster','Cover','Cover image'),F('year','Year'),F('studio','Studio'),F('format','Format','TV, movie or OVA'),F('episodes','Episodes'),F('genres','Genre','Genres'),F('status','Status','Airing status'),F('rating','AniList score','Provider score (out of 10)'),F('url','AniList','Link to the page')]
  :[F('poster','Cover','Cover image'),F('year','Year'),F('author','Author','Story and art'),F('format','Format','Manga, novel or one-shot'),F('chapters','Chapters'),F('volumes','Volumes'),F('genres','Genre','Genres'),F('status','Status','Publishing status'),F('rating','AniList score','Provider score (out of 10)'),F('url','AniList','Link to the page')]});

// ── Games: RAWG (your key, sent as a query parameter) ──
const rawgUrl=(path,key,params={})=>{const u=new URL('https://api.rawg.io/api/'+path);u.searchParams.set('key',String(key||'').trim());for(const [k,v] of Object.entries(params))if(v)u.searchParams.set(k,v);return u.href;};
const rawg={id:'rawg',name:'RAWG',kind:'game',key:'rawg',idTrait:'RAWG',credit:'Data from RAWG (rawg.io).',
 link:slug=>'https://rawg.io/games/'+slug,idFromLink:v=>v.match(/rawg\.io\/games\/([\w-]+)/)?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic(rawgUrl('games',key,{search:q,page_size:'10',search_precise:'true',dates:y?`${y}-01-01,${y}-12-31`:''}),{signal,keyed:'RAWG'});
  return (d.results||[]).map(m=>({id:s(m.slug)||String(m.id),title:s(m.name),year:year(m.released),poster:s(m.background_image),subtitle:list((m.parent_platforms||[]).map(p=>p.platform?.name),3),popularity:Number(m.added)||0}));},
 async details(id,key,signal){if(!/^[\w-]+$/.test(id))throw Error('Not a RAWG game id.');const m=await getPublic(rawgUrl('games/'+id,key),{signal,keyed:'RAWG'});
  return {id:s(m.slug)||String(m.id),title:s(m.name),year:year(m.released),poster:s(m.background_image),developer:list((m.developers||[]).map(x=>x.name),2),publisher:list((m.publishers||[]).map(x=>x.name),2),
   platforms:list((m.parent_platforms||[]).map(p=>p.platform?.name),5),genres:list((m.genres||[]).map(g=>g.name)),metacritic:m.metacritic?String(m.metacritic):'',playtime:m.playtime?m.playtime+(m.playtime===1?' hour':' hours'):'',
   rating:m.rating?String(m.rating):'',url:'https://rawg.io/games/'+(s(m.slug)||m.id)};},
 fields:[F('poster','Cover','Cover image'),F('year','Year','Release year'),F('developer','Developer'),F('publisher','Publisher'),F('platforms','Platforms'),F('genres','Genre','Genres'),F('metacritic','Metacritic'),F('playtime','Playtime','Average playtime'),F('rating','RAWG rating','Provider rating (out of 5)'),F('url','RAWG','Link to the page')]};

// ── Podcasts: Apple Podcasts search (no key) and Podcast Index (your key and secret) ──
const appleLink=v=>s(v).replace(/\?.*$/,'');
const appleRecord=m=>({id:String(m.collectionId),title:s(m.collectionName),year:'',poster:s(m.artworkUrl600||m.artworkUrl100),host:s(m.artistName),genres:list((m.genres||[]).filter(g=>g!=='Podcasts')),
 episodes:m.trackCount?String(m.trackCount):'',latest:s(m.releaseDate).slice(0,10),feed:s(m.feedUrl),url:appleLink(m.collectionViewUrl)||'https://podcasts.apple.com/podcast/id'+m.collectionId});
const PODCAST_FIELDS=(linkTrait)=>[F('poster','Cover','Artwork'),F('host','Host','Host or publisher'),F('genres','Genre','Categories'),F('episodes','Episodes'),F('latest','Latest episode','Date of the newest episode'),F('feed','Feed','RSS feed address'),F('url',linkTrait,'Link to the page')];
const applePodcasts={id:'apple-podcasts',name:'Apple Podcasts',kind:'podcast',key:null,idTrait:'Apple Podcasts',credit:'Data from the Apple Podcasts search API.',
 link:id=>'https://podcasts.apple.com/podcast/id'+id,idFromLink:v=>v.match(/podcasts\.apple\.com\/.*\bid(\d+)/)?.[1]||'',
 // Apple allows about 20 searches a minute per address, so requests are spaced out.
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic('https://itunes.apple.com/search?media=podcast&entity=podcast&limit=10&term='+encodeURIComponent(q),{signal,gap:3000});
  return (d.results||[]).map(m=>{const r=appleRecord(m);return {id:r.id,title:r.title,year:'',poster:s(m.artworkUrl100)||r.poster,subtitle:r.host,popularity:0};});},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not an Apple Podcasts id.');const d=await getPublic('https://itunes.apple.com/lookup?entity=podcast&id='+id,{signal,gap:3000});
  if(!d.results?.length)throw Error('That podcast was not found.');return appleRecord(d.results[0]);},
 fields:PODCAST_FIELDS('Apple Podcasts')};
/** Podcast Index signs each request: SHA-1 of key + secret + the current Unix time. The key is stored as "key:secret". */
export async function podcastIndexHeaders(stored,now=Date.now()){
 const [key,secret]=String(stored||'').trim().split(':');if(!key||!secret)throw Error('Podcast Index needs both the API key and the secret.');
 const date=String(Math.floor(now/1000)),hash=await crypto.subtle.digest('SHA-1',new TextEncoder().encode(key+secret+date));
 return {'X-Auth-Key':key,'X-Auth-Date':date,Authorization:[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')};
}
const piRecord=f=>({id:String(f.id),title:s(f.title),year:'',poster:s(f.artwork||f.image),host:s(f.author||f.ownerName),genres:list(Object.values(f.categories||{})),episodes:f.episodeCount?String(f.episodeCount):'',
 latest:f.newestItemPubdate?new Date(f.newestItemPubdate*1000).toISOString().slice(0,10):'',feed:s(f.url),url:'https://podcastindex.org/podcast/'+f.id});
const podcastIndex={id:'podcastindex',name:'Podcast Index',kind:'podcast',key:'podcastindex',idTrait:'Podcast Index',credit:'Data from Podcast Index (podcastindex.org).',
 link:id=>'https://podcastindex.org/podcast/'+id,idFromLink:v=>v.match(/podcastindex\.org\/podcast\/(\d+)/)?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic('https://api.podcastindex.org/api/1.0/search/byterm?max=10&q='+encodeURIComponent(q),{signal,headers:await podcastIndexHeaders(key),keyed:'Podcast Index'});
  return (d.feeds||[]).map(f=>{const r=piRecord(f);return {id:r.id,title:r.title,year:'',poster:r.poster,subtitle:r.host,popularity:0};});},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not a Podcast Index id.');const d=await getPublic('https://api.podcastindex.org/api/1.0/podcasts/byfeedid?id='+id,{signal,headers:await podcastIndexHeaders(key),keyed:'Podcast Index'});
  if(!d.feed?.id)throw Error('That podcast was not found.');return piRecord(d.feed);},
 fields:PODCAST_FIELDS('Podcast Index')};

// ── Music extras: Last.fm (your key) adds listener counts and community tags ──
const LASTFM_BLANK=/2a96cbd8b46e442fc41c2b86b821562f/;
const fmImage=imgs=>{const a=(Array.isArray(imgs)?imgs:[]).filter(i=>s(i['#text'])&&!LASTFM_BLANK.test(i['#text']));return s((a.find(i=>i.size==='mega')||a.find(i=>i.size==='extralarge')||a[a.length-1]||{})['#text']);};
// An album is "artist/album", each part URI-encoded, matching the page address last.fm/music/Artist/Album.
const fmId=(artist,album)=>encodeURIComponent(artist)+'/'+encodeURIComponent(album);
const fmPart=v=>{try{return decodeURIComponent(v.replace(/\+/g,' '));}catch{return '';}};
async function lastfm(params,key,signal){
 const u=new URL('https://ws.audioscrobbler.com/2.0/');for(const [k,v] of Object.entries({...params,api_key:String(key||'').trim(),format:'json'}))u.searchParams.set(k,v);
 const d=await getPublic(u.href,{signal,gap:250,keyed:'Last.fm'});
 if(d.error)throw Error(d.error===10||d.error===26?'Last.fm rejected the key. Check it in Settings → Connections.':d.error===29?'Last.fm rate limit reached. Try again in a minute.':d.error===6?'Not found on Last.fm.':s(d.message)||'Last.fm request failed.');
 return d;
}
const lastFm={id:'lastfm',name:'Last.fm',kind:'album',key:'lastfm',idTrait:'Last.fm',credit:'Data from Last.fm.',
 link:id=>'https://www.last.fm/music/'+id.split('/').map(p=>encodeURIComponent(decodeURIComponent(p)).replace(/%20/g,'+')).join('/'),
 idFromLink:v=>{const m=v.match(/last\.fm\/(?:[a-z]{2}\/)?music\/([^/?#]+)\/([^/?#]+)/);if(!m||m[2]==='_')return '';const a=fmPart(m[1]),b=fmPart(m[2]);return a&&b?fmId(a,b):'';},
 async search(q,y,key,signal){if(!q.trim())return [];const d=await lastfm({method:'album.search',album:q,limit:'10'},key,signal);
  return (d.results?.albummatches?.album||[]).map(a=>({id:fmId(s(a.artist),s(a.name)),title:s(a.name),year:'',poster:fmImage(a.image),subtitle:s(a.artist),popularity:0}));},
 async details(id,key,signal){const [a,b]=String(id).split('/').map(p=>{try{return decodeURIComponent(p);}catch{return '';}});if(!a||!b)throw Error('Not a Last.fm album.');
  const d=await lastfm({method:'album.getinfo',artist:a,album:b,autocorrect:'1'},key,signal),m=d.album||{};
  const tags=(Array.isArray(m.tags?.tag)?m.tags.tag:m.tags?.tag?[m.tags.tag]:[]).map(t=>s(t.name).toLowerCase()).filter(t=>t&&!/^\d{2,4}s?$|albums? i own|favou?rite/.test(t));
  return {id:fmId(s(m.artist)||a,s(m.name)||b),title:s(m.name)||b,year:'',poster:fmImage(m.image),artist:s(m.artist)||a,genres:list(tags),listeners:m.listeners?Number(m.listeners).toLocaleString('en-US'):'',url:s(m.url)};},
 fields:[F('poster','Cover','Cover art'),F('artist','Artist'),F('genres','Genre','Top tags'),F('listeners','Last.fm listeners','Listener count'),F('url','Last.fm','Link to the page')]};

// ── Episode and track lists (opt-in; merged by src/lookup-progress.mjs) ──
// Each returns groups: [{name:'Season 1'|'Specials'|'Episodes'|'Tracks'|'Disc 2', items:[{text}]}].
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const day=v=>{const m=s(v).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${Number(m[3])} ${MONTHS[Number(m[2])-1]} ${m[1]}`:'';};
const mins=n=>n>0?Math.round(n)+' min':'';
const clock=ms=>{if(!(ms>0))return '';const t=Math.round(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
const line=(...parts)=>parts.map(x=>s(String(x??''))).filter(Boolean).join(' · ');
const seasonGroups=eps=>{const by=new Map();for(const e of eps){const name=e.season>0?'Season '+e.season:'Specials';if(!by.has(name))by.set(name,[]);by.get(name).push(e);}
 return [...by].sort(([a],[b])=>(a==='Specials')-(b==='Specials')||Number(a.slice(7))-Number(b.slice(7))).map(([name,list])=>({name,items:list.map((e,i)=>({text:line(e.season>0?`S${e.season}E${e.number??i+1}`:`Special ${e.number??i+1}`,e.title,day(e.date))}))}));};
tvmaze.episodes=async(id,key,signal)=>{if(!/^\d+$/.test(id))throw Error('Not a TVmaze show id.');const d=await getPublic(`https://api.tvmaze.com/shows/${id}/episodes?specials=1`,{signal});
 return seasonGroups((Array.isArray(d)?d:[]).map(e=>({season:e.type==='regular'?Number(e.season)||0:0,number:e.type==='regular'?e.number:null,title:e.name,date:e.airdate})));};
tmdbTv.episodes=async(id,key,signal)=>{if(!/^\d+$/.test(id))throw Error('Not a TMDB show id.');
 const show=await getJson(new URL('https://api.themoviedb.org/3/tv/'+id),'tmdb',key,signal),numbers=(show.seasons||[]).map(x=>x.season_number).filter(n=>Number.isInteger(n)),eps=[];
 // TMDB returns up to 20 seasons per request through append_to_response.
 for(let i=0;i<numbers.length;i+=20){const u=new URL('https://api.themoviedb.org/3/tv/'+id);u.searchParams.set('append_to_response',numbers.slice(i,i+20).map(n=>'season/'+n).join(','));const d=await getJson(u,'tmdb',key,signal);
  for(const n of numbers.slice(i,i+20))for(const e of d['season/'+n]?.episodes||[])eps.push({season:n,number:e.episode_number,title:e.name,date:e.air_date});}
 return seasonGroups(eps);};
const animeEpisodes=async(id,key,signal)=>{if(!/^\d+$/.test(id))throw Error('Not an AniList id.');
 const d=await getPublic('https://graphql.anilist.co',{signal,method:'POST',body:JSON.stringify({query:'query($id:Int){Media(id:$id){episodes nextAiringEpisode{episode} streamingEpisodes{title}}}',variables:{id:Number(id)}})});
 const m=d.data?.Media||{},named=new Map();
 // Streaming sites give titles like "Episode 3 - Killing Magic"; shows without them get numbered episodes.
 for(const e of m.streamingEpisodes||[]){const t=s(e.title).match(/^Episode\s+(\d+)\s*[-:–]\s*(.+)$/i);if(t&&!named.has(Number(t[1])))named.set(Number(t[1]),t[2].trim());}
 const total=Math.min(2000,m.episodes||(m.nextAiringEpisode?.episode?m.nextAiringEpisode.episode-1:0)||Math.max(0,...named.keys()));
 return total?[{name:'Episodes',items:Array.from({length:total},(_,i)=>({text:line('E'+(i+1),named.get(i+1))}))}]:[];};
const podcastItems=list=>[{name:'Episodes',items:list.filter(e=>e.title).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>({text:line(e.title,day(e.date),mins(e.minutes))}))}];
applePodcasts.episodes=async(id,key,signal)=>{if(!/^\d+$/.test(id))throw Error('Not an Apple Podcasts id.');
 // The newest 20 episodes; refreshing later appends newer ones.
 const d=await getPublic(`https://itunes.apple.com/lookup?id=${id}&entity=podcastEpisode&limit=20`,{signal,gap:3000});
 return podcastItems((d.results||[]).filter(e=>e.wrapperType==='podcastEpisode').map(e=>({title:s(e.trackName),date:s(e.releaseDate),minutes:(Number(e.trackTimeMillis)||0)/60000})));};
podcastIndex.episodes=async(id,key,signal)=>{if(!/^\d+$/.test(id))throw Error('Not a Podcast Index id.');
 const d=await getPublic(`https://api.podcastindex.org/api/1.0/episodes/byfeedid?max=20&id=${id}`,{signal,headers:await podcastIndexHeaders(key),keyed:'Podcast Index'});
 return podcastItems((d.items||[]).map(e=>({title:s(e.title),date:e.datePublished?new Date(e.datePublished*1000).toISOString():'',minutes:(Number(e.duration)||0)/60})));};
const trackGroups=media=>{const discs=media.filter(m=>m.tracks.length);return discs.map((m,i)=>({name:discs.length>1?'Disc '+(i+1):'Tracks',items:m.tracks.map((t,j)=>({text:line(`${t.number||j+1}. ${t.title}`,clock(t.ms))}))}));};
musicBrainz.episodes=async(id,key,signal)=>{if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Not a MusicBrainz id.');
 const d=await getPublic(`https://musicbrainz.org/ws/2/release?release-group=${id}&status=official&inc=recordings+media&limit=25&fmt=json`,{signal,gap:1100,retries:3});
 // An album has many releases (countries, reissues); the earliest official one is the original track list.
 const releases=(d.releases||[]).filter(r=>(r.media||[]).some(m=>(m.tracks||[]).length)).sort((a,b)=>(s(a.date)||'9999').localeCompare(s(b.date)||'9999'));
 const r=releases[0];if(!r)return [];
 return trackGroups(r.media.map(m=>({tracks:(m.tracks||[]).map(t=>({number:s(t.number),title:s(t.title||t.recording?.title),ms:Number(t.length||t.recording?.length)||0}))})));};
lastFm.episodes=async(id,key,signal)=>{const [a,b]=String(id).split('/').map(p=>{try{return decodeURIComponent(p);}catch{return '';}});if(!a||!b)throw Error('Not a Last.fm album.');
 const d=await lastfm({method:'album.getinfo',artist:a,album:b,autocorrect:'1'},key,signal),t=d.album?.tracks?.track,list=Array.isArray(t)?t:t?[t]:[];
 return trackGroups([{tracks:list.map((x,i)=>({number:String(x['@attr']?.rank||i+1),title:s(x.name),ms:(Number(x.duration)||0)*1000}))}]);};

/** Checks a key with one small request before it is saved. */
// ── YouTube: through RemoNook's sync server (it holds the key; docs/YOUTUBE.md) ──
// Videos and playlists are ordinary bullets with `video` recipe Traits, so #views collections can
// sort by Minutes, filter by Status, group by Channel and total a course's length.
const YT_CREDIT='Data from YouTube. Searches use RemoNook’s shared daily YouTube allowance; pasting a link uses almost none.';
const enc=encodeURIComponent;
const youtubeVideos={id:'youtube',name:'YouTube',kind:'video',key:null,server:true,submitSearch:true,noTitleSearch:true,idTrait:'YouTube',credit:YT_CREDIT,
 link:id=>videoLink(id),idFromLink:v=>{const r=youtubeRef(v);return r?.video||'';},instant:q=>!!youtubeRef(q),
 async search(q,y,key,signal){const ref=youtubeRef(q);
  if(ref?.video)return [videoRecordToLookup(await youtubeVideo(ref.video))];
  if(ref?.list)throw Error('That is a playlist link. Switch to YouTube playlists to import it.');
  const d=await youtubeGet('/youtube/search?type=video&q='+enc(q),signal);
  return (d.results||[]).map(r=>({id:r.id,title:r.title,year:String(r.published||'').slice(0,4),poster:r.thumbnail||`https://i.ytimg.com/vi/${r.id}/hqdefault.jpg`,subtitle:r.channel,popularity:0}));},
 async details(id){return videoRecordToLookup(await youtubeVideo(id));},
 // New items start as To watch; refreshing never touches Status, so Watched is never undone.
 afterCreate(doc,noteId,record,make=uuid){return noteTrait(doc,noteId,'Status')?doc:setNoteTrait(doc,noteId,'Status','To watch',make);},
 fields:[F('poster','Cover','Thumbnail'),F('channel','Channel'),F('minutes','Minutes','Length in minutes (for sorting and totals)'),F('length','Length','Length as 1:02:15'),F('published','Published','Upload date'),F('url','YouTube','Link to the video')]};
const youtubePlaylists={id:'youtube-playlists',name:'YouTube playlists',kind:'video',key:null,server:true,submitSearch:true,noTitleSearch:true,idTrait:'YouTube',credit:YT_CREDIT,
 link:id=>playlistLink(id),idFromLink:v=>{const r=youtubeRef(v);return r&&!r.video?r.list:'';},instant:q=>!!youtubeRef(q)?.list,
 async search(q,y,key,signal){const ref=youtubeRef(q);
  if(ref?.list){const p=await youtubePlaylist(ref.list,signal);return [{id:p.id,title:p.title,year:'',poster:p.poster,subtitle:p.subtitle,popularity:0}];}
  if(ref?.video)throw Error('That is a video link. Switch to YouTube to add a single video.');
  const d=await youtubeGet('/youtube/search?type=playlist&q='+enc(q),signal);
  return (d.results||[]).map(r=>({id:r.id,title:r.title,year:'',poster:r.thumbnail,subtitle:[r.channel,'playlist'].filter(Boolean).join(' · '),popularity:0}));},
 async details(id,key,signal){return youtubePlaylist(id,signal);},
 afterCreate(doc,noteId,record,make=uuid){return record.playlist?importPlaylist(doc,noteId,record.playlist,make):doc;},
 fields:[F('poster','Cover','Thumbnail'),F('channel','Channel'),F('videos','Videos','Number of videos'),F('url','YouTube','Link to the playlist')]};
// A playlist found by search is usually added right after: keep it a few minutes (the server caches too).
const playlists=new Map();
async function youtubePlaylist(id,signal){
 const hit=playlists.get(id);let p=hit&&hit.at>Date.now()-300000?hit.p:null;
 if(!p){p=(await youtubeGet('/youtube/playlist?id='+enc(id),signal)).playlist;playlists.set(id,{p,at:Date.now()});}const total=p.items.reduce((n,x)=>n+(x.durationSeconds||0),0);
 return {id:p.id,title:p.title||'Untitled playlist',year:'',poster:p.thumbnail||p.items[0]?.thumbnail||'',channel:p.channel,videos:String(p.items.length),url:playlistLink(p.id),
  subtitle:[p.channel,p.items.length+(p.items.length===1?' video':' videos'),formatLength(total)].filter(Boolean).join(' · '),playlist:p};
}
/**
 * A playlist as a #views collection: the note gets #views and the `video` recipe (Compact list by default),
 * one item per video not already in it (matched by its YouTube link), a Watched count kept in step with
 * the items' Status, and two saved views on the first import. Existing items are never rewritten.
 */
export function importPlaylist(doc,noteId,playlist,make=uuid){
 let next=doc;const node=next.tables.bullets.find(n=>n.id===noteId);if(!node)throw Error('This note was removed.');
 // The playlist's own Traits (and its Watched count) go in first: once tagged #views, a note's Traits
 // block can't be added any more (items carry Traits), though an existing one stays.
 if(noteTrait(next,noteId,'Watched')==null)next=setNoteTrait(next,noteId,'Watched','0/0',make);
 if(!noteTrait(next,noteId,'YouTube')&&playlist.id)next=setNoteTrait(next,noteId,'YouTube',playlistLink(playlist.id),make);
 if(!noteTrait(next,noteId,'Channel')&&playlist.channel)next=setNoteTrait(next,noteId,'Channel',playlist.channel,make);
 if(!/(?:^|\s)#views(?=$|\s|[.,!?])/i.test(node.text))next=withNodes(next,next.tables.bullets.map(n=>n.id===noteId?{...n,text:(n.text.trimEnd()+' #views').trim()}:n));
 const first=traitView(next,noteId).recipe!=='video';
 if(first){next=setTraitView(next,noteId,{recipe:'video'},make);if(!next.web.bulletViews?.[noteId])next=setBulletView(next,noteId,'list');}
 const have=new Set();for(const n of next.tables.bullets)if(n.parentId===noteId&&!isTraitsBlock(n)){const v=youtubeRef(String(noteTrait(next,n.id,'YouTube')||''))?.video;if(v)have.add(v);}
 for(const it of (playlist.items||[]).slice(0,500)){if(have.has(it.id))continue;have.add(it.id);
  const rec=videoRecordToLookup({id:it.id,title:it.title,channel:it.channel||playlist.channel||'',published:it.published||'',durationSeconds:it.durationSeconds||0,thumbnail:it.thumbnail||''});
  const r=createLookupNote(next,noteId,youtubeVideos,rec,defaultFieldIds(youtubeVideos),make);next=youtubeVideos.afterCreate(r.doc,r.id,rec,make);}
 if(first&&traitView(next,noteId).tabs.length===1){const all=traitView(next,noteId).tabs[0].id;
  let t=addTraitTab(next,noteId,'To watch',make);next=setTraitView(t.doc,noteId,{conditions:[{key:'Status',op:'is',value:'To watch'}],match:'all'},make);
  t=addTraitTab(next,noteId,'Short ones',make);next=setTraitView(t.doc,noteId,{conditions:[{key:'Minutes',op:'lt',value:'15'}],match:'all',sort:'Minutes',dir:'asc'},make);
  next=switchTraitTab(next,noteId,all,make);}
 const count=String((playlist.items||[]).length);if(noteTrait(next,noteId,'Videos')!==count&&noteTrait(next,noteId,'Videos')!=null)next=setNoteTrait(next,noteId,'Videos',count,make);
 return recountStatus(next,noteId,make);
}
/**
 * Chapters as plain child bullets ("0:00 Intro"), so each can hold notes without becoming another
 * player (a link in bullet text would embed one). The video card links each time. Existing ones are kept.
 */
export function addChapters(doc,noteId,chapters,make=uuid){
 const kids=doc.tables.bullets.filter(n=>n.parentId===noteId),have=new Set(kids.map(n=>String(n.text||'').trim()));
 let pos=kids.reduce((m,n)=>Math.max(m,n.position),-1)+1;const add=[];
 for(const c of chapters){const label=`${c.stamp} ${c.title}`;if(have.has(label))continue;have.add(label);add.push(bullet(make(),{parentId:noteId,position:pos++,text:label}));}
 return add.length?{doc:withNodes(doc,[...doc.tables.bullets,...add]),added:add.length}:{doc,added:0};
}
export {chaptersFrom};

export async function testProviderKey(provider,key,signal){
 if(!String(key||'').trim())throw Error('Paste a key first.');
 if(provider==='tmdb'||provider==='omdb')return testMovieKey(provider,key,signal);
 if(provider==='rawg')await rawg.search('portal','',key,signal);
 else if(provider==='podcastindex')await podcastIndex.search('radiolab','',key,signal);
 else if(provider==='lastfm')await lastFm.search('ok computer','',key,signal);
 else if(provider==='gemini')await testGeminiKey(key,signal);
 else throw Error('Unknown provider.');
 return true;
}

export const SOURCES=[tmdbMovie,omdbMovie,tmdbTv,tvmaze,openLibrary,musicBrainz,lastFm,anilist('anime'),anilist('manga'),rawg,applePodcasts,podcastIndex,youtubeVideos,youtubePlaylists];
export const sourcesFor=kind=>SOURCES.filter(x=>x.kind===kind);
export const sourceById=id=>SOURCES.find(x=>x.id===id)||null;

// ── Generic note operations (shared by every source) ──
export const defaultFieldIds=source=>source.fields.map(f=>f.id);
/** The id a note was matched to before, read from the source's link Trait, so later updates are exact. */
export function savedLookupId(doc,noteId,source){return source.idFromLink(String(noteTrait(doc,noteId,source.idTrait)||''));}
/** Planned Trait changes. Fill-missing by default; overwrite replaces existing values. The user's own Rating is never a target. */
export function planTraits(doc,noteId,source,record,fieldIds=defaultFieldIds(source),overwrite=false,additionalCover=false){
 const changes=[];
 for(const f of source.fields){if(!fieldIds.includes(f.id))continue;let key=f.trait;const after=String(record[f.prop]||'').trim();if(!after)continue;
  if(f.id==='poster'&&additionalCover)key=`Cover (${source.name})`;
  if(key==='Cover'&&noteTrait(doc,noteId,'Cover')==null&&noteTrait(doc,noteId,'Poster')!=null)key='Poster';
  const before=noteTrait(doc,noteId,key)??'';if(before===after||(before&&!overwrite))continue;changes.push({key,before,after});}
 return changes;
}
/** A new note in a collection, titled and filled with the chosen Traits. */
export function createLookupNote(doc,parentId,source,record,fieldIds=defaultFieldIds(source),make){
 const r=newCollectionItem(doc,parentId,[],make);
 let next=withNodes(r.doc,r.doc.tables.bullets.map(n=>n.id===r.id?{...n,text:record.title||'Untitled'}:n));
 const block=next.tables.bullets.find(n=>n.parentId===r.id&&n.traitsBlock);if(block)next=withNodes(next,next.tables.bullets.filter(n=>!(n.parentId===block.id&&!n.text)));
 for(const c of planTraits(next,r.id,source,record,fieldIds,true))next=setNoteTrait(next,r.id,c.key,c.after,make);
 return {doc:next,id:r.id};
}
/** Which lookup kind a collection or note uses: its tag first, then the collection recipe. */
export function lookupKind(doc,id,recipe){const n=doc.tables.bullets.find(b=>b.id===id);return kindFromTags(n?.text)||(movieSearchEnabled(n?.text)?'movie':null)||kindFromRecipe(recipe);}
export {isTraitsBlock};
