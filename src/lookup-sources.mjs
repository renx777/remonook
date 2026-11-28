// Lookup sources: one small description per database, so every content type shares the same
// Add / Update / Match screens, key handling, matching and review (see docs/LOOKUP.md).
// A source: {id, name, kind, key (connection it needs, or null), credit, idTrait, link(id), idFromLink(v),
//            search(query, year, key, signal) -> results, details(id, key, signal) -> record, fields}.
// A field: {id, trait, label, prop}. Preferences store field ids, so they carry across sources.
import {noteTrait,setNoteTrait,newCollectionItem,isTraitsBlock} from './traits-block.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {getJson,searchMovies,movieDetails,movieSearchEnabled} from './movie-search.mjs';

export const KINDS={
 movie:{noun:'movie',nouns:'movies',add:'Add movie',tag:'moviesearch',recipe:'movie',placeholder:'Title, e.g. Alien'},
 tv:{noun:'show',nouns:'shows',add:'Add show',tag:'tvsearch',recipe:'tv',placeholder:'Title, e.g. Severance'},
 book:{noun:'book',nouns:'books',add:'Add book',tag:'booksearch',recipe:'book',placeholder:'Title or author, e.g. Dune'},
 album:{noun:'album',nouns:'albums',add:'Add album',tag:'musicsearch',recipe:'album',placeholder:'Album, e.g. OK Computer'},
 anime:{noun:'anime',nouns:'anime',add:'Add anime',tag:'animesearch',recipe:'anime',placeholder:'Title, e.g. Frieren'},
 manga:{noun:'manga',nouns:'manga',add:'Add manga',tag:'mangasearch',recipe:'manga',placeholder:'Title, e.g. Berserk'},
};
/** Which lookup a note's text turns on: #MovieSearch, #TVSearch, #BookSearch, #MusicSearch, #AnimeSearch or #MangaSearch. */
export function kindFromTags(text){const t=String(text||'').toLowerCase();for(const [kind,k] of Object.entries(KINDS))if(new RegExp(`(?:^|\\s)#${k.tag}(?=$|\\s|[.,!?])`).test(t))return kind;return null;}
export const kindFromRecipe=r=>Object.entries(KINDS).find(([,k])=>k.recipe===r)?.[0]||null;

// Polite pacing per host: Open Library and MusicBrainz ask for about one request a second.
const lanes=new Map();
function paced(host,gap){const prev=lanes.get(host)||Promise.resolve();let release;const next=new Promise(r=>release=r);lanes.set(host,prev.then(()=>next));return prev.then(()=>()=>setTimeout(release,gap));}
async function getPublic(url,{signal,gap=0,retries=2,method='GET',body}={}){
 const u=new URL(url);let done=gap?await paced(u.host,gap):()=>{};
 try{
  for(let attempt=0;;attempt++){
   let r;try{r=await fetch(u,{signal,method,body,redirect:'follow',credentials:'omit',referrerPolicy:'no-referrer',headers:body?{'content-type':'application/json',accept:'application/json'}:{accept:'application/json'}});}
   catch(e){if(e.name==='AbortError')throw e;throw Error('Could not reach '+u.host+'. Check your connection.');}
   if((r.status===503||r.status===429)&&attempt<retries){await new Promise(res=>setTimeout(res,1200*(attempt+1)));continue;}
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
 link:id=>`https://anilist.co/${kind}/${id}`,idFromLink:v=>v.match(new RegExp(`anilist\\.co/${kind}/(\\d+)`))?.[1]||'',
 async search(q,y,key,signal){if(!q.trim())return [];const d=await getPublic('https://graphql.anilist.co',{signal,method:'POST',body:JSON.stringify({query:`query($q:String,$t:MediaType){Page(perPage:10){media(search:$q,type:$t,sort:SEARCH_MATCH){${AL_MEDIA}}}}`,variables:{q,t:kind.toUpperCase()}})});
  return (d.data?.Page?.media||[]).map(m=>{const r=alRecord(m);return {id:r.id,title:r.title,altTitles:r.altTitles,year:r.year,poster:s(m.coverImage?.large),subtitle:[r.format,kind==='anime'?r.studio:r.author].filter(Boolean).join(' · '),popularity:r.popularity};});},
 async details(id,key,signal){if(!/^\d+$/.test(id))throw Error('Not an AniList id.');const d=await getPublic('https://graphql.anilist.co',{signal,method:'POST',body:JSON.stringify({query:`query($id:Int){Media(id:$id){${AL_MEDIA}}}`,variables:{id:Number(id)}})});
  if(!d.data?.Media)throw Error('Not found on AniList.');return alRecord(d.data.Media);},
 fields:kind==='anime'?[F('poster','Cover','Cover image'),F('year','Year'),F('studio','Studio'),F('format','Format','TV, movie or OVA'),F('episodes','Episodes'),F('genres','Genre','Genres'),F('status','Status','Airing status'),F('rating','AniList score','Provider score (out of 10)'),F('url','AniList','Link to the page')]
  :[F('poster','Cover','Cover image'),F('year','Year'),F('author','Author','Story and art'),F('format','Format','Manga, novel or one-shot'),F('chapters','Chapters'),F('volumes','Volumes'),F('genres','Genre','Genres'),F('status','Status','Publishing status'),F('rating','AniList score','Provider score (out of 10)'),F('url','AniList','Link to the page')]});

export const SOURCES=[tmdbMovie,omdbMovie,tmdbTv,tvmaze,openLibrary,musicBrainz,anilist('anime'),anilist('manga')];
export const sourcesFor=kind=>SOURCES.filter(x=>x.kind===kind);
export const sourceById=id=>SOURCES.find(x=>x.id===id)||null;

// ── Generic note operations (shared by every source) ──
export const defaultFieldIds=source=>source.fields.map(f=>f.id);
/** The id a note was matched to before, read from the source's link Trait, so later updates are exact. */
export function savedLookupId(doc,noteId,source){return source.idFromLink(String(noteTrait(doc,noteId,source.idTrait)||''));}
/** Planned Trait changes. Fill-missing by default; overwrite replaces existing values. The user's own Rating is never a target. */
export function planTraits(doc,noteId,source,record,fieldIds=defaultFieldIds(source),overwrite=false){
 const changes=[];
 for(const f of source.fields){if(!fieldIds.includes(f.id))continue;let key=f.trait;const after=String(record[f.prop]||'').trim();if(!after)continue;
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
