// Live results under a "#query <search>" bullet (query-block.mjs). Uses the same search as the search box.
import {useContext,useMemo} from 'react';
import type {Node} from './data';
import {SearchContext} from './SearchBox';
import {searchMatcher} from './search.mjs';
import {traitBulletIds,traitTextByNote} from './traits-block.mjs';
import {queryResults} from './query-block.mjs';
import {Icon} from './icons';
import './query-block.css';

export function QueryBlock({id,query,nodes,media,onOpen}:{id:string;query:string;nodes:Node[];media:any[];onOpen:(id:string)=>void}){
 const {times}=useContext(SearchContext);
 const result=useMemo(()=>{
  if(!query)return {total:0,items:[]};
  const words=traitTextByNote(nodes),m=searchMatcher(nodes,media,times,Date.now(),(n:Node)=>words.get(n.mirrorSourceId||n.id)||'');
  return queryResults(nodes,id,query,m,{hidden:traitBulletIds(nodes)});
 },[id,query,nodes,media,times]);
 return <section className="query-block" aria-label={`Query results for ${query||'empty query'}`} contentEditable={false} onMouseDown={e=>e.stopPropagation()}>
  <header><Icon name="search" size={13}/><span>{query?`Query · ${result.total} ${result.total===1?'match':'matches'}`:'Type a search after #query, for example #query is:todo #work'}</span></header>
  {result.items.length>0&&<ul>{result.items.map(item=><li key={item.id}><button type="button" className={item.done?'is-done':''} onClick={()=>onOpen(item.id)}>
   {item.task&&<span className="query-check" aria-hidden="true">{item.done?'☑':'☐'}</span>}
   <span className="query-text">{item.text||'Untitled'}</span>{item.path&&<small>{item.path}</small>}
  </button></li>)}</ul>}
  {result.total>result.items.length&&<p>Showing {result.items.length} of {result.total}. Narrow the search to see the rest.</p>}
 </section>;
}
