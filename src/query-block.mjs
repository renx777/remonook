// Live query blocks (docs/QUERY-BLOCKS.md): a bullet that starts with "#query <search>" lists every bullet that
// matches the search, kept up to date as notes change. The search language is the one in search.mjs.
import {index,descendants} from './domain.mjs';
import {notePath,displayText} from './relations.mjs';

const QUERY=/^\s*#query(?![\p{L}\p{N}_/-])\s*(.*)$/isu;
/** The search after "#query", trimmed ("" when the block has no search yet), or null when the text is not a query block. */
export function queryOf(text){const m=QUERY.exec(text||'');return m?m[1].trim():null;}

/** Bullets matching `matches(node,query)`, leaving out the block, its children, other query blocks and code. */
export function queryResults(nodes,id,query,matches,{limit=20,hidden=new Set()}={}){
 const idx=index(nodes),skip=descendants(nodes,id),items=[];let total=0;
 if(!query)return {total,items};
 for(const n of nodes){
  if(skip.has(n.id)||hidden.has(n.id)||queryOf(n.text)!==null)continue;
  if(!n.text.trim()&&!n.taskState)continue;
  if(!matches(n,query))continue;
  total++;
  if(items.length<limit){const path=notePath(nodes,n.parentId,idx);items.push({id:n.id,text:displayText(n.text),path,done:n.taskState==='DONE',task:n.taskState&&n.taskState!=='NONE'});}
 }
 return {total,items};
}
