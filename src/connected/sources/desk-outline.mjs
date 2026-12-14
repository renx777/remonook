// Live RN2 source: the Agent desk as it exists in the signed-in account's own notes (Slice 2).
// Read-only and pure: it never writes, fetches or stores anything. Only the account that holds the
// desk can see it (decision F5); RemoNook observes itself, so the bundled roster is the right plan.
import roster from '../../../harness/assignments.json' with {type:'json'};
import {index} from '../../domain.mjs';
import {notePath} from '../../relations.mjs';
import {deskTitle,deskFromOutline} from '../adapters/rn2.mjs';
import {collect} from '../reducer.mjs';

/** True when the bullet or one of its parents is deleted (in Trash). */
function removed(idx,node){
 for(let n=node,seen=0;n&&seen<1000;n=idx.byId.get(n.parentId),seen++)if(n.deleted)return true;
 return false;
}

/** Bullets that can be replayed as a desk: titled "Session messages" or "Agent desk", and not in Trash. */
export function findDesks(nodes){
 if(!Array.isArray(nodes))return [];
 const idx=index(nodes);
 return nodes.filter(n=>deskTitle(n.text)&&!removed(idx,n)).map(n=>({id:n.id,title:deskTitle(n.text),path:notePath(nodes,n.parentId,idx)||'Home'}))
  .sort((a,b)=>a.path.localeCompare(b.path)||a.id.localeCompare(b.id));
}

/**
 * Facts for the reducer from the chosen desk bullet. Errors are reported, never thrown at the caller.
 * @param {any[]} nodes @param {string} rootId @param {{observedAt?:string,plan?:any[]}} [options]
 */
export function liveDeskFacts(nodes,rootId,{observedAt,plan=roster}={}){
 try{
  const idx=index(nodes),root=idx.byId.get(rootId);
  if(root&&removed(idx,root))throw Error('The Agent desk is in Trash.');
  return {facts:collect(null,{adapter:'rn2',access:'private',observedAt,desk:{plan,markdown:deskFromOutline(nodes,rootId)}}),error:''};
 }catch(error){
  return {facts:null,error:/** @type {Error} */(error).message};
 }
}

export const ROSTER_SIZE=roster.length;
