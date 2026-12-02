import {igdb,useIgdbAvailable} from './igdb-client';
import {type ReactNode,useContext,useEffect,useMemo,useRef,useState} from 'react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {Sheet} from './Sheet';
import {Icon} from './icons';
import {Clapperboard,Tv,BookOpen,Disc3,Sparkles,BookMarked,Gamepad2,Podcast,MonitorPlay} from 'lucide-react';
import {traitView,noteTrait} from './traits-block.mjs';
import {youtubeRef} from './youtube.mjs';
import {movieQuery,movieTargets,bestMatch,normTitle,applyMoviePlans} from './movie-search.mjs';
import {KINDS,sourcesFor,sourceById,lookupKind,kindFromRecipe,planTraits,createLookupNote,savedLookupId,defaultFieldIds,importPlaylist} from './lookup-sources.mjs';
import {accountLocalKey} from './data';
import {PROGRESS,mergeList} from './lookup-progress.mjs';
import {movieKey,useMovieKeys,movieFieldPrefs,type MovieProvider} from './movie-keys';
import './movie-search.css';

type Kind=keyof typeof KINDS;
type Field={id:string;trait:string;label:string;prop:string};
type Source={id:string;name:string;kind:Kind;key:MovieProvider|null;credit:string;idTrait:string;fields:Field[];
 search:(q:string,y:string,key:string,signal?:AbortSignal)=>Promise<Item[]>;details:(id:string,key:string,signal?:AbortSignal)=>Promise<Item>;
 episodes?:(id:string,key:string,signal?:AbortSignal)=>Promise<Group[]>;
 // YouTube: searches cost shared quota, so they run on Enter (links run at once); never searched by title on update.
 submitSearch?:boolean;instant?:(q:string)=>boolean;noTitleSearch?:boolean;afterCreate?:(doc:any,id:string,record:Item)=>any};
type Group={name:string;items:{text:string}[]};
type Item={id:string;title:string;year:string;poster:string;url?:string;subtitle?:string;popularity?:number;[k:string]:any};
type Change={key:string;before:string;after:string};
type Row={id:string;text:string;status:'checking'|'exact'|'likely'|'ambiguous'|'none'|'current'|'error';item?:Item;candidates?:Item[];changes?:Change[];error?:string;groups?:Group[];added?:number;listError?:string};
const ICON:Record<Kind,typeof Clapperboard>={movie:Clapperboard,tv:Tv,book:BookOpen,album:Disc3,anime:Sparkles,manga:BookMarked,game:Gamepad2,podcast:Podcast,video:MonitorPlay};
const EMOJI:Record<Kind,string>={movie:'🎬',tv:'📺',book:'📘',album:'💿',anime:'✨',manga:'📖',game:'🎮',podcast:'🎙️',video:'▶️'};
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
const count=(n:number,k:Kind)=>`${n} ${n===1?KINDS[k].noun:KINDS[k].nouns}`;
const keyFor=(s:Source)=>s.key?movieKey(s.key):'';
const openConnections=()=>window.dispatchEvent(new CustomEvent('remo-open-settings',{detail:'connections'}));

// Per-kind choices kept on this device for this account: which source to use and which Traits to fill.
const SOURCE_PREF=(k:Kind)=>accountLocalKey('remo-lookup-source-'+k);
const FIELD_PREF=(k:Kind)=>accountLocalKey('remo-lookup-fields-'+k);
const read=(k:string)=>{try{return localStorage.getItem(k);}catch{return null;}};
const write=(k:string,v:string)=>{try{localStorage.setItem(k,v);}catch{}};
// Movie field choices used to be stored by Trait name; map them to field ids once.
const OLD_MOVIE:Record<string,string>={Cover:'poster',Year:'year',Director:'director',Genre:'genres',Runtime:'runtime','TMDB rating':'rating',Link:'url'};
function fieldPrefs(kind:Kind,source:Source):string[]{
 const all=defaultFieldIds(source);
 try{const v=JSON.parse(read(FIELD_PREF(kind))||'null');if(Array.isArray(v))return v.filter(x=>typeof x==='string');}catch{}
 if(kind==='movie'){const old=movieFieldPrefs([]);if(old.length)return old.map(k=>OLD_MOVIE[k]).filter(Boolean);}
 return all;
}
const saveFieldPrefs=(kind:Kind,v:string[])=>write(FIELD_PREF(kind),JSON.stringify(v));
// Episode and track lists are opt-in per kind, remembered on this device.
const LIST_PREF=(k:Kind)=>accountLocalKey('remo-lookup-lists-'+k);
const listName=(kind:Kind)=>(PROGRESS as any)[kind]?.list as string|undefined;
const listsOn=(kind:Kind,source:Source)=>!!(listName(kind)&&source.episodes&&read(LIST_PREF(kind))==='1');
function ListToggle({kind,source,value,onChange}:{kind:Kind;source:Source;value:boolean;onChange:(v:boolean)=>void}){
 const name=listName(kind),trait=(PROGRESS as any)[kind]?.trait;if(!name||!source.episodes)return null;
 return <label className="movie-remember"><input type="checkbox" checked={value} onChange={e=>{onChange(e.target.checked);write(LIST_PREF(kind),e.target.checked?'1':'0');}}/>Add the {name} as checkboxes, with a {trait} count</label>;
}
const listCount=(kind:Kind,n:number)=>`${n} ${listName(kind)==='track list'?(n===1?'track':'tracks'):(n===1?'episode':'episodes')}`;

function Thumb({src,size=40,kind}:{src?:string;size?:number;kind:Kind}){
 // Not every item has a cover (the Cover Art Archive often has none): fall back to the kind's emoji.
 // Albums and podcasts have square art, games wide screenshots, the rest portrait posters.
 const [failed,setFailed]=useState(''),w=kind==='game'?size*1.5:size,h=kind==='album'||kind==='podcast'?size:kind==='game'?size:size*1.5;
 return src&&failed!==src?<img className="movie-thumb" style={{width:w,height:h}} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>:<span className="movie-thumb is-empty" style={{width:w,height:h}} aria-hidden="true">{EMOJI[kind]}</span>;
}
// Only kinds whose every source needs a key (movies, games) can reach this.
const NEEDS:Partial<Record<Kind,{title:string;text:string}>>={movie:{title:'Connect a movie database',text:'Add your free TMDB key once in Settings → Connections. It stays on this device.'},game:{title:'Connect RAWG for games',text:'Add your free RAWG key once in Settings → Connections. It stays on this device.'}};
function ConnectFirst({kind}:{kind:Kind}){const n=NEEDS[kind]||NEEDS.movie!;return <div className="rn-empty movie-connect"><h3>{n.title}</h3><p>{n.text}</p><button className="movie-btn primary" onClick={openConnections}>Open Connections</button></div>;}
function FieldChips({kind,source,fields,onChange}:{kind:Kind;source:Source;fields:string[];onChange:(v:string[])=>void}){
 const shown=source.fields.filter(f=>fields.includes(f.id)).length;
 return <details className="movie-fields"><summary>Traits to fill <span>{shown} of {source.fields.length}</span></summary><div className="rn-sheet-row">{source.fields.map(f=><button key={f.id} type="button" className="rn-fchip" title={f.label} aria-pressed={fields.includes(f.id)} onClick={()=>{const next=fields.includes(f.id)?fields.filter(x=>x!==f.id):[...fields,f.id];onChange(next);saveFieldPrefs(kind,next);}}>{f.id==='url'?'Link':f.trait}</button>)}</div></details>;
}
const changeLine=(source:Source)=>(c:Change)=><li key={c.key}><b>{c.key}</b>{c.before?<><s>{c.before.length>40?c.before.slice(0,40)+'…':c.before}</s> → </>:' '}<span>{/^https:/.test(c.after)&&c.key!==source.idTrait?'new image':c.after}</span></li>;
const label=(m:Item)=>[m.title,m.year].filter(Boolean).join(' ');
const meta=(m:Item)=>[m.year||'Year unknown',m.subtitle].filter(Boolean).join(' · ');

/**
 * Lookups for a collection (Add, Update from …) or one note in it (Match on …).
 * The kind comes from a tag (#MovieSearch, #TVSearch, #BookSearch, #MusicSearch, #AnimeSearch, #MangaSearch)
 * or the collection's Trait recipe. Sources are described in lookup-sources.mjs.
 */
export function MovieSearch({id,compact=false}:{id:string;compact?:boolean}){
 const ctx=useContext(NoteMetadataContext),keys=useMovieKeys(),[picked,setPicked]=useState<string|null>(null);
 const [sheet,setSheet]=useState<'add'|'update'|'match'|null>(null),anchor=useRef<HTMLButtonElement>(null),[fetching,setFetching]=useState(''),[fetchError,setFetchError]=useState('');
 const node=ctx?.doc.tables.bullets.find(n=>n.id===id);
 const recipe=useMemo(()=>{try{return ctx?traitView(ctx.doc,id).recipe:'';}catch{return '';}},[ctx?.doc,id]);
 const parent=node?.parentId?ctx?.doc.tables.bullets.find(n=>n.id===node.parentId):undefined;
 const parentRecipe=useMemo(()=>{try{return ctx&&parent?traitView(ctx.doc,parent.id).recipe:'';}catch{return '';}},[ctx?.doc,parent?.id]);
 const own=ctx&&node?lookupKind(ctx.doc,id,recipe) as Kind|null:null,above=ctx&&parent?lookupKind(ctx.doc,parent.id,parentRecipe) as Kind|null:null;
 const byRecipe=!!recipe&&own===kindFromRecipe(recipe);
 const collection=!!own&&(byRecipe||!above),kind=(collection?own:above||own) as Kind|null;
 const igdbReady=useIgdbAvailable(kind==='game');
 if(!ctx||!node||!kind)return null;
 const k=KINDS[kind],children=movieTargets(ctx.doc,id).length,off=!!ctx.disabled||!ctx.save;
 // Keyless sources always work; TMDB and OMDb need a connected key.
 const usable=(sourcesFor(kind) as Source[]).filter(s=>!s.key||keys.keyed.includes(s.key));
 if(igdbReady)usable.unshift(igdb);
 const stored=kind==='movie'?usable.find(s=>s.key===keys.provider)?.id:read(SOURCE_PREF(kind));
 const source=usable.find(s=>s.id===picked)||usable.find(s=>s.id===stored)||usable[0]||null;
 const choose=(s:Source)=>{setPicked(s.id);if(kind!=='movie')write(SOURCE_PREF(kind),s.id);};
 const name=source?.name||(kind==='game'?'RAWG':'TMDB'),KindIcon=ICON[kind];
 // More than one usable source: a quick switch at the top of each sheet. The movie default lives in Settings.
 const switcher=usable.length>1&&source?<div className="rn-seg movie-source" role="group" aria-label={kind==='movie'?'Movie database':`${cap(k.noun)} source`}>{usable.map(s=><button type="button" key={s.id} aria-pressed={source.id===s.id} onClick={()=>choose(s)}>{s.name}</button>)}</div>:null;
 const multipleCovers=usable.filter(item=>item.fields.some(field=>field.id==='poster')).length>1;
 const close=()=>{setSheet(null);if(kind==='movie')setPicked(null);};
 // A playlist imported from YouTube keeps its link, so new videos can be fetched later (append only).
 const playlistRef=kind==='video'&&collection?youtubeRef(String(noteTrait(ctx.doc,id,'YouTube')||'')):null,playlistId=playlistRef&&!playlistRef.video?playlistRef.list:'';
 const refreshPlaylist=async()=>{setFetchError('');setFetching('busy');try{const before=movieTargets(ctx.doc,id).length;const rec:any=await (sourceById('youtube-playlists') as any).details(playlistId,'');let added=0;
  await ctx.save!(d=>{const next=importPlaylist(d,id,rec.playlist);added=movieTargets(next,id).length-before;return next;});setFetching(added?`Added ${added} ${added===1?'video':'videos'}`:'Up to date');setTimeout(()=>setFetching(''),2500);}
  catch(e:any){setFetching('');setFetchError(e.message);}};
 const body=(el:ReactNode)=>source?<>{switcher}{el}</>:<ConnectFirst kind={kind}/>;
 return <section className={compact?"movie-bar is-compact":"movie-bar"} aria-label={`${cap(k.noun)} lookups`}>
  {collection?<>
   <button className="movie-btn movie-add" aria-label={k.add} title={`${k.add} from search`} disabled={off} onClick={e=>{anchor.current=e.currentTarget;setSheet('add');}}>{compact?<KindIcon size={15}/>:<Icon name="plus" size={15}/>}<span>{kind==='video'?'Add from YouTube':k.add}</span></button>
   <button className="movie-btn movie-update" title={`Update from ${name}`} disabled={off||!children} onClick={e=>{anchor.current=e.currentTarget;setSheet('update');}}><Icon name="refresh" size={15}/>{compact?<span className="sr-only">Update from {name}</span>:<>Update from {name}</>}</button>
   {playlistId&&<button className="movie-btn" disabled={off||fetching==='busy'} title="Add videos added to this YouTube playlist since the last import" onClick={()=>void refreshPlaylist()}><Icon name="refresh" size={15}/>{fetching==='busy'?'Checking…':fetching||'Check for new lessons'}</button>}
  </>:<button className="movie-btn" disabled={off} onClick={e=>{anchor.current=e.currentTarget;setSheet('match');}}><Icon name="search" size={15}/>{kind==='video'&&youtubeRef(String(noteTrait(ctx.doc,id,'YouTube')||''))?.video?'Change video':'Match on '+name}</button>}
  {fetchError&&<span role="alert" className="movie-error">{fetchError}</span>}
  {!source&&!compact&&<button className="movie-link" onClick={openConnections}>{(NEEDS[kind]||NEEDS.movie!).title}</button>}
  {sheet==='add'&&<Sheet wide anchor={anchor.current} label={k.add} onClose={close}><div className="movie-sheet">{body(<AddItem key={source?.id} id={id} kind={kind} source={source!}/>)}</div></Sheet>}
  {sheet==='update'&&<Sheet wide anchor={anchor.current} label={`Update ${k.nouns}`} onClose={close}><div className="movie-sheet">{body(<UpdateItems key={source?.id} id={id} kind={kind} source={source!} multipleCovers={multipleCovers} onDone={()=>setSheet(null)}/>)}</div></Sheet>}
  {sheet==='match'&&<Sheet wide anchor={anchor.current} label={`Match ${k.noun}`} onClose={close}><div className="movie-sheet">{body(<MatchItem key={source?.id} id={id} kind={kind} source={source!} multipleCovers={multipleCovers} onDone={()=>setSheet(null)}/>)}</div></Sheet>}
 </section>;
}

/** For sources that search on Enter: the text to search now (a pasted link searches at once). */
function useSubmitted(source:Source,query:string){const [submitted,setSubmitted]=useState('');const live=!source.submitSearch||!!source.instant?.(query);
 return {query:live?query:submitted,onKeyDown:(e:{key:string;preventDefault:()=>void})=>{if(e.key==='Enter'&&source.submitSearch){e.preventDefault();setSubmitted(query);}},hint:source.submitSearch&&!live&&query.trim()!==submitted.trim()&&query.trim().length>1};}
function useSearch(source:Source,kind:Kind,query:string,year:string){
 const [results,setResults]=useState<Item[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const q=query.trim();if(q.length<2){setResults([]);setError('');return;}const c=new AbortController();setBusy(true);
  const t=setTimeout(()=>{source.search(q,year,keyFor(source),c.signal).then(r=>{setResults(r);setError(r.length?'':`No ${KINDS[kind].nouns} found. Try another spelling${year?' or remove the year':''}.`);}).catch(e=>{if(e.name!=='AbortError')setError(e.message);}).finally(()=>{if(!c.signal.aborted)setBusy(false);});},source.key?350:500);
  return ()=>{clearTimeout(t);c.abort();};},[source,query,year]);
 return {results,busy,error};
}

function AddItem({id,kind,source}:{id:string;kind:Kind;source:Source}){
 const ctx=useContext(NoteMetadataContext)!,k=KINDS[kind],[query,setQuery]=useState(''),[fields,setFields]=useState(()=>fieldPrefs(kind,source)),[added,setAdded]=useState<Record<string,string>>({}),[error,setError]=useState(''),[lists,setLists]=useState(()=>listsOn(kind,source));
 const submit=useSubmitted(source,query),{results,busy,error:searchError}=useSearch(source,kind,submit.query,'');
 // Items already in this list, by title and year, so a mistaken add can be removed from here too.
 const existing=useMemo(()=>{const m=new Map<string,string>();for(const n of movieTargets(ctx.doc,id) as any[]){const q=movieQuery(n,ctx.doc);m.set(normTitle(q.title)+'|'+q.year,n.id);}return m;},[ctx.doc,id]);
 const remove=(noteId:string,itemId:string)=>{if(!ctx.trash||ctx.disabled)return;ctx.trash([noteId]);setAdded(a=>{const n={...a};delete n[itemId];return n;});};
 const add=async(m:Item)=>{setError('');setAdded(a=>({...a,[m.id]:'adding'}));try{const full=source.id===igdb.id?m:await source.details(m.id,keyFor(source));let created='',groups:Group[]=[],warn='';
  if(lists&&source.episodes){try{groups=await source.episodes(full.id,keyFor(source));}catch(e:any){warn=e.message;}}
  await ctx.save!(d=>{const r=createLookupNote(d,id,source,full,fields);created=r.id;const made=source.afterCreate?source.afterCreate(r.doc,r.id,full):r.doc;return groups.length?mergeList(made,r.id,kind,groups).doc:made;});setAdded(a=>({...a,[m.id]:'added:'+created}));if(warn)setError(`Added without the ${listName(kind)}: ${warn}`);}catch(e:any){setAdded(a=>{const n={...a};delete n[m.id];return n;});setError(e.message);}};
 return <>
  <h2>{kind==='anime'||kind==='manga'?k.add:`Add ${kind==='album'?'an':'a'} ${k.noun}`}</h2>
  <label className="movie-search-box"><Icon name="search" size={16}/><input autoFocus aria-label={`Search ${k.nouns}`} placeholder={k.placeholder} value={query} onKeyDown={submit.onKeyDown} onChange={e=>setQuery(e.target.value)}/></label>
  {submit.hint&&<p className="movie-muted">Press Enter to search. Each search uses part of RemoNook’s shared daily YouTube allowance; pasting a link uses almost none.</p>}
  <FieldChips kind={kind} source={source} fields={fields} onChange={setFields}/>
  <ListToggle kind={kind} source={source} value={lists} onChange={setLists}/>
  {(searchError||error)&&<p role="alert" className="movie-error">{error||searchError}</p>}
  <ul className="movie-results" aria-busy={busy}>{results.map(m=>{const state=added[m.id],noteId=state?.startsWith('added:')?state.slice(6):existing.get(normTitle(m.title)+'|'+m.year)||existing.get(normTitle(m.title)+'|')||'',have=!!noteId&&!state;
   return <li key={m.id}><Thumb kind={kind} src={m.poster}/><span className="movie-result-text"><b>{m.title}</b><small>{meta(m)}</small></span>
    {state?.startsWith('added')||have?<span className="movie-added">{state?<span className="movie-done">✓ Added</span>:<span className="movie-muted">In list</span>}{ctx.trash&&noteId&&<button className="movie-link" disabled={ctx.disabled} aria-label={`Remove ${label(m)} from the list`} onClick={()=>remove(noteId,m.id)}>Remove</button>}</span>:<button className="movie-btn" disabled={!!state||ctx.disabled} aria-label={`Add ${label(m)}`} onClick={()=>void add(m)}>{state?'Adding…':'Add'}</button>}</li>;})}</ul>
  {busy&&!results.length&&<p className="movie-muted">Searching…</p>}
  <p className="movie-muted movie-credit">{source.credit}</p>
 </>;
}

async function withList(row:Row,doc:any,source:Source,kind:Kind,lists:boolean,signal?:AbortSignal):Promise<Row>{
 if(!lists||!source.episodes||!row.item)return row;
 try{const groups=await source.episodes(row.item.id,keyFor(source),signal),added=mergeList(doc,row.id,kind,groups).added;return {...row,groups,added,status:row.status==='current'&&added?'exact':row.status};}
 catch(e:any){if(e.name==='AbortError')throw e;return {...row,listError:e.message};}
}
async function lookup(doc:any,source:Source,kind:Kind,target:any,fields:string[],overwrite:boolean,additionalCover:boolean,lists:boolean,signal:AbortSignal):Promise<Row>{
 const key=keyFor(source),base={id:target.id,text:target.text};
 try{
  const saved=savedLookupId(doc,target.id,source);
  let match:Item|null=null,confidence:Row['status']='exact',candidates:Item[]=[];
  if(saved)match=await source.details(saved,key,signal);
  else{const q=movieQuery(target,doc);if(!q.title||source.noTitleSearch)return {...base,status:'none'};const found=await source.search(q.title,'',key,signal);const r=bestMatch(found,q);candidates=r.candidates as Item[];if(!r.match)return {...base,status:r.confidence as Row['status'],candidates};confidence=r.confidence as Row['status'];match=source.id===igdb.id?r.match:await source.details(r.match.id,key,signal);}
  const changes=planTraits(doc,target.id,source,match,fields,overwrite,additionalCover) as Change[];
  return withList({...base,status:changes.length?confidence:'current',item:match!,changes,candidates},doc,source,kind,lists,signal);
 }catch(e:any){if(e.name==='AbortError')throw e;return {...base,status:'error',error:e.message};}
}

function UpdateItems({id,kind,source,onDone,multipleCovers}:{id:string;kind:Kind;source:Source;onDone:()=>void;multipleCovers:boolean}){
 const [additionalCover,setAdditionalCover]=useState(false);
 const ctx=useContext(NoteMetadataContext)!,[fields,setFields]=useState(()=>fieldPrefs(kind,source)),[overwrite,setOverwrite]=useState(false),[lists,setLists]=useState(()=>listsOn(kind,source));
 const [rows,setRows]=useState<Row[]>([]),[picked,setPicked]=useState<Set<string>>(new Set()),[running,setRunning]=useState(false),[message,setMessage]=useState(''),abort=useRef<AbortController|null>(null);
 const targets=movieTargets(ctx.doc,id).slice(0,200),line=changeLine(source);
 useEffect(()=>()=>abort.current?.abort(),[]);
 const run=async()=>{abort.current?.abort();const c=new AbortController();abort.current=c;setRunning(true);setMessage('');setPicked(new Set());
  const out:Row[]=targets.map((t:any)=>({id:t.id,text:t.text,status:'checking'}));setRows([...out]);
  let next=0;const worker=async()=>{while(next<targets.length&&!c.signal.aborted){const i=next++;try{out[i]=await lookup(ctx.doc,source,kind,targets[i],fields,overwrite,additionalCover,lists,c.signal);}catch{return;}setRows([...out]);if(out[i].status==='error'&&/rate limit|rejected|busy/i.test(out[i].error||'')){c.abort();setMessage(out[i].error||'');}}};
  // Keyed APIs take three at a time; keyless ones are paced per host inside lookup-sources.
  await Promise.all(source.key?[worker(),worker(),worker()]:[worker(),worker()]);
  setPicked(new Set(out.filter(r=>r.status==='exact'&&(r.changes?.length||r.added)).map(r=>r.id)));
  setRows(out.filter(row=>row.status!=='checking'));
  setRunning(false);};
 const choose=async(row:Row,m:Item)=>{setRows(rs=>rs.map(r=>r.id===row.id?{...r,status:'checking'}:r));try{const full=source.id===igdb.id?m:await source.details(m.id,keyFor(source));const changes=planTraits(ctx.doc,row.id,source,full,fields,overwrite,additionalCover) as Change[];const next=await withList({...row,status:changes.length?'exact':'current',item:full,changes},ctx.doc,source,kind,lists);setRows(rs=>rs.map(r=>r.id===row.id?next:r));if(changes.length||next.added)setPicked(p=>new Set(p).add(row.id));}catch(e:any){setRows(rs=>rs.map(r=>r.id===row.id?{...r,status:'error',error:e.message}:r));}};
 const apply=async()=>{const chosen=rows.filter(r=>picked.has(r.id)&&(r.changes?.length||r.added)),plans=chosen.map(r=>({id:r.id,text:r.text,changes:r.changes||[]}));try{await ctx.save!(d=>chosen.reduce((doc,r)=>r.groups?.length?mergeList(doc,r.id,kind,r.groups).doc:doc,applyMoviePlans(d,plans)));setMessage(`Updated ${count(chosen.length,kind)}. Undo is available.`);setRows([]);setPicked(new Set());}catch(e:any){setMessage(e.message);}};
 const done=rows.filter(r=>r.status!=='checking').length,counts=rows.reduce((a:any,r)=>{a[r.status]=(a[r.status]||0)+1;return a;},{});
 return <>
  <h2>Update {count(targets.length,kind)}</h2>
  {!rows.length&&<><p className="movie-muted">Fills Traits from {source.name}. Notes matched before use their saved link, so they always find the same {KINDS[kind].noun}.</p>
   {source.id===igdb.id&&<button type="button" className="movie-btn" onClick={()=>{setFields(['poster']);setAdditionalCover(false);setOverwrite(true);}}>Replace cover only</button>}
   {multipleCovers&&source.fields.some(field=>field.id==='poster')&&<label className="movie-remember">
     <input type="checkbox" checked={additionalCover} onChange={event=>{setAdditionalCover(event.target.checked);if(event.target.checked&&!fields.includes('poster'))setFields([...fields,'poster']);}}/>
     Keep {source.name} artwork as an additional cover
   </label>}
   <FieldChips kind={kind} source={source} fields={fields} onChange={setFields}/>
   <label className="movie-remember"><input type="checkbox" checked={overwrite} onChange={e=>setOverwrite(e.target.checked)}/>Replace values that are already filled</label>
   <ListToggle kind={kind} source={source} value={lists} onChange={setLists}/>
   <button className="movie-btn primary movie-wide" disabled={!targets.length||!fields.length} onClick={()=>void run()}>Check {count(targets.length,kind)}</button></>}
  {rows.length>0&&<p className="movie-progress" role="status">{running?`Checking ${done} of ${rows.length}…`:[counts.exact&&`${counts.exact} ready`,counts.likely&&`${counts.likely} likely`,counts.ambiguous&&`${counts.ambiguous} need a choice`,counts.current&&`${counts.current} up to date`,(counts.none||0)+(counts.error||0)?`${(counts.none||0)+(counts.error||0)} not found`:''].filter(Boolean).join(' · ')}{running&&<button className="movie-link" onClick={()=>abort.current?.abort()}>Stop</button>}</p>}
  <ul className="movie-review">{rows.filter(r=>r.status!=='current').map(r=><li key={r.id} className={'is-'+r.status}>
   {(r.status==='exact'||r.status==='likely')&&r.item?<label className="movie-review-head"><input type="checkbox" checked={picked.has(r.id)} onChange={()=>setPicked(p=>{const n=new Set(p);n.has(r.id)?n.delete(r.id):n.add(r.id);return n;})}/><Thumb kind={kind} src={r.item.poster} size={32}/><span><b>{r.text||'Untitled'}</b><small>{r.status==='likely'?'Likely: ':''}{r.item.title}{r.item.year?` (${r.item.year})`:''}</small></span></label>
    :<div className="movie-review-head"><Thumb kind={kind} size={32}/><span><b>{r.text||'Untitled'}</b><small>{r.status==='checking'?'Checking…':r.status==='ambiguous'?'Which one?':r.status==='error'?r.error:`No match. Open the ${KINDS[kind].noun} and use Match.`}</small></span></div>}
   {(r.status==='exact'||r.status==='likely')&&(!!r.changes?.length||!!r.added||!!r.listError)&&<ul className="movie-changes">{(r.changes||[]).map(line)}{!!r.added&&<li><b>{cap(listName(kind)||'')}</b><span>+{listCount(kind,r.added)}</span></li>}{r.listError&&<li><b>{cap(listName(kind)||'')}</b>not loaded: {r.listError}</li>}</ul>}
   {r.status==='ambiguous'&&<div className="movie-candidates">{(r.candidates||[]).map(m=><button key={m.id} className="movie-candidate" onClick={()=>void choose(r,m)}><Thumb kind={kind} src={m.poster} size={28}/><span>{m.title}<small>{meta(m)}</small></span></button>)}</div>}
  </li>)}</ul>
  {message&&<p role="status" className={/Updated/.test(message)?'movie-ok':'movie-error'}>{message}</p>}
  {rows.length>0&&!running&&<div className="movie-actions"><button className="movie-btn" onClick={()=>{setRows([]);setMessage('');}}>Back</button><button className="movie-btn primary" disabled={!picked.size||ctx.disabled} onClick={()=>void apply()}>Apply to {count(picked.size,kind)}</button></div>}
  {!rows.length&&/Updated/.test(message)&&<div className="movie-actions"><button className="movie-btn" onClick={onDone}>Done</button></div>}
 </>;
}

function MatchItem({id,kind,source,onDone,multipleCovers}:{id:string;kind:Kind;source:Source;onDone:()=>void;multipleCovers:boolean}){
 const [additionalCover,setAdditionalCover]=useState(false);
 const ctx=useContext(NoteMetadataContext)!,node=ctx.doc.tables.bullets.find(n=>n.id===id)!,initial=movieQuery(node,ctx.doc);
 const [query,setQuery]=useState(initial.title),[year,setYear]=useState(initial.year),[fields,setFields]=useState(()=>fieldPrefs(kind,source)),[overwrite,setOverwrite]=useState(true),[lists,setLists]=useState(()=>listsOn(kind,source)),[groups,setGroups]=useState<Group[]|null>(null);
 const [chosen,setChosen]=useState<Item|null>(null),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const submit=useSubmitted(source,query),{results,busy,error:searchError}=useSearch(source,kind,submit.query,year);
 const changes=chosen?planTraits(ctx.doc,id,source,chosen,fields,overwrite,additionalCover) as Change[]:[],added=chosen&&lists&&groups?mergeList(ctx.doc,id,kind,groups).added:0,total=changes.length+added+(chosen&&source.afterCreate&&chosen.playlist?1:0);
 // Load the list once a match is chosen (or the toggle is turned on afterwards).
 useEffect(()=>{if(!chosen||!lists||!source.episodes||groups)return;let live=true;source.episodes(chosen.id,keyFor(source)).then(g=>{if(live)setGroups(g);}).catch(e=>{if(live)setError(`The ${listName(kind)} could not be loaded: ${e.message}`);});return ()=>{live=false;};},[chosen,lists]);
 const pick=async(m:Item)=>{setError('');setGroups(null);try{setChosen(source.id===igdb.id?m:await source.details(m.id,keyFor(source)));}catch(e:any){setError(e.message);}};
 const apply=async()=>{setSaving(true);try{await ctx.save!(d=>{let next=applyMoviePlans(d,[{id,text:node.text,changes}]);if(source.afterCreate&&chosen)next=source.afterCreate(next,id,chosen);return added&&groups?mergeList(next,id,kind,groups).doc:next;});onDone();}catch(e:any){setError(e.message);setSaving(false);}};
 const who=chosen&&(chosen.director||chosen.creator||chosen.author||chosen.artist||chosen.studio);
 return <>
  <h2>Match “{initial.title||node.text}”</h2>
  {!chosen?<>
   <div className="movie-query"><label className="movie-search-box"><Icon name="search" size={16}/><input autoFocus aria-label={`${cap(KINDS[kind].noun)} title`} value={query} onKeyDown={submit.onKeyDown} onChange={e=>setQuery(e.target.value)}/></label><input className="movie-year" aria-label="Year" placeholder="Year" inputMode="numeric" maxLength={4} value={year} onChange={e=>setYear(e.target.value.replace(/\D/g,''))}/></div>
   {submit.hint&&<p className="movie-muted">Press Enter to search.</p>}
   {(searchError||error)&&<p role="alert" className="movie-error">{error||searchError}</p>}
   <ul className="movie-results" aria-busy={busy}>{results.map(m=><li key={m.id}><Thumb kind={kind} src={m.poster}/><span className="movie-result-text"><b>{m.title}</b><small>{meta(m)}</small></span><button className="movie-btn" onClick={()=>void pick(m)}>Choose</button></li>)}</ul>
  </>:<>
   <div className="movie-chosen"><Thumb kind={kind} src={chosen.poster} size={56}/><span><b>{chosen.title}{chosen.year?` (${chosen.year})`:''}</b><small>{[who,chosen.genres,chosen.runtime||chosen.format].filter(Boolean).join(' · ')}</small><button className="movie-link" onClick={()=>setChosen(null)}>Choose another</button></span></div>
   {source.id===igdb.id&&<button type="button" className="movie-btn" onClick={()=>{setFields(['poster']);setAdditionalCover(false);setOverwrite(true);}}>Replace cover only</button>}
   {multipleCovers&&source.fields.some(field=>field.id==='poster')&&<label className="movie-remember">
     <input type="checkbox" checked={additionalCover} onChange={event=>{setAdditionalCover(event.target.checked);if(event.target.checked&&!fields.includes('poster'))setFields([...fields,'poster']);}}/>
     Keep {source.name} artwork as an additional cover
   </label>}
   <FieldChips kind={kind} source={source} fields={fields} onChange={setFields}/>
   <label className="movie-remember"><input type="checkbox" checked={overwrite} onChange={e=>setOverwrite(e.target.checked)}/>Replace values that are already filled</label>
   <ListToggle kind={kind} source={source} value={lists} onChange={setLists}/>
   {lists&&source.episodes&&!groups&&!error&&<p className="movie-muted">Loading the {listName(kind)}…</p>}
   {total?<ul className="movie-changes">{changes.map(changeLine(source))}{!!added&&<li><b>{cap(listName(kind)||'')}</b><span>+{listCount(kind,added)}</span></li>}</ul>:<p className="movie-muted">Nothing to change. This note already has these values.</p>}
   {error&&<p role="alert" className="movie-error">{error}</p>}
   <div className="movie-actions"><button className="movie-btn primary" disabled={!total||saving||ctx.disabled} onClick={()=>void apply()}>Apply {total} {total===1?'change':'changes'}</button></div>
  </>}
 </>;
}
