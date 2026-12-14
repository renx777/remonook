// Live RN2 source: the Agent desk as it exists in the signed-in account's own notes (Slice 2).
// Read-only and pure: it never writes, fetches or stores anything. Only the account that holds the
// desk can see it (decision F5); RemoNook observes itself, so the bundled roster is the right plan.
import roster from '../../../harness/assignments.json' with {type:'json'};
import {notePath} from '../../relations.mjs';
import {deskTitle,deskFromOutline} from '../adapters/rn2.mjs';
import {collect} from '../reducer.mjs';

// deskFromOutline reads the desk bullet and four levels below it (threads, events, replies).
const DEPTH=4;

/**
 * One linear pass over the workspace: bullets by id and children by parent, unsorted.
 * Cheaper than a full index, and shared by findDesks and the desk reader.
 * @param {any[]|null|undefined} nodes
 */
export function scanWorkspace(nodes){
 const byId=new Map(),children=new Map(),candidates=[];
 for(const n of Array.isArray(nodes)?nodes:[]){
  byId.set(n.id,n);
  const list=children.get(n.parentId);
  if(list)list.push(n);else children.set(n.parentId,[n]);
  if(deskTitle(n.text))candidates.push(n);
 }
 return {byId,children,candidates};
}

/** True when the bullet or one of its parents is deleted (in Trash). */
function removed(byId,node){
 for(let n=node,seen=0;n&&seen<1000;n=byId.get(n.parentId),seen++)if(n.deleted)return true;
 return false;
}

/**
 * Bullets that can be replayed as a desk: titled "Session messages" or "Agent desk", not in Trash.
 * A desk inside another desk (the usual Agent desk → Session messages layout) is one desk: only the
 * innermost is offered, so the common layout needs no choice.
 * @param {any[]|null|undefined} nodes @param {ReturnType<typeof scanWorkspace>} [scan]
 */
export function findDesks(nodes,scan=scanWorkspace(nodes)){
 const {byId,candidates}=scan;
 const live=candidates.filter(n=>!removed(byId,n)),ids=new Set(live.map(n=>n.id)),outer=new Set();
 for(const n of live)for(let p=byId.get(n.parentId),seen=0;p&&seen<1000;p=byId.get(p.parentId),seen++)if(ids.has(p.id))outer.add(p.id);
 return live.filter(n=>!outer.has(n.id))
  .map(n=>({id:n.id,title:deskTitle(n.text),path:notePath(nodes,n.parentId,{byId})||'Home',threads:(scan.children.get(n.id)||[]).filter(c=>!c.deleted).length}))
  .sort((a,b)=>a.path.localeCompare(b.path)||a.id.localeCompare(b.id));
}

/**
 * The desk to open when the user hasn't chosen one on this device: the only desk, or the only desk
 * that has threads. An empty desk elsewhere (a new or test bullet) never displaces the real one.
 * @param {{id:string,threads:number}[]} desks @param {string} [stored]
 */
export function defaultDesk(desks,stored=''){
 if(stored&&desks.some(d=>d.id===stored))return stored;
 if(desks.length===1)return desks[0].id;
 const used=desks.filter(d=>d.threads>0);
 return used.length===1?used[0].id:'';
}

/** The desk bullet and everything deskFromOutline can read below it, in a stable order. */
function subtree(scan,rootId){
 const root=scan.byId.get(rootId);
 if(!root)return [];
 const out=[root];
 let level=[root];
 for(let depth=0;depth<DEPTH&&level.length;depth++){
  const next=[];
  for(const n of level)for(const c of scan.children.get(n.id)||[])next.push(c);
  out.push(...next);level=next;
 }
 return out;
}

/**
 * Facts for the reducer from the chosen desk bullet. Errors are reported, never thrown at the caller.
 * @param {any[]} nodes @param {string} rootId @param {{observedAt?:string,plan?:any[],scan?:ReturnType<typeof scanWorkspace>}} [options]
 */
export function liveDeskFacts(nodes,rootId,{observedAt,plan=roster,scan=scanWorkspace(nodes)}={}){
 try{
  const root=scan.byId.get(rootId);
  if(root&&removed(scan.byId,root))throw Error('The Agent desk is in Trash.');
  // Only the desk's own bullets are replayed, so the size of the rest of the workspace doesn't matter.
  const own=root?subtree(scan,rootId):nodes;
  return {facts:collect(null,{adapter:'rn2',access:'private',observedAt,desk:{plan,markdown:deskFromOutline(own,rootId)}}),error:''};
 }catch(error){
  return {facts:null,error:/** @type {Error} */(error).message};
 }
}

/**
 * A reader that replays the desk again only when one of the desk's own bullets (or the clock) changed.
 * Edits elsewhere in the workspace reuse the last result. Bullets are replaced, never mutated, on edit.
 */
export function createDeskReader(){
 /** @type {{rootId:string,observedAt:string|undefined,parts:any[],result:{facts:any,error:string}}|null} */
 let last=null;
 /** @param {any[]} nodes @param {string} rootId @param {{observedAt?:string,plan?:any[],scan?:ReturnType<typeof scanWorkspace>}} [options] */
 return function read(nodes,rootId,options={}){
  const scan=options.scan||scanWorkspace(nodes),parts=subtree(scan,rootId);
  if(last&&last.rootId===rootId&&last.observedAt===options.observedAt&&last.parts.length===parts.length&&parts.every((n,i)=>n===last?.parts[i]))return last.result;
  const result=liveDeskFacts(nodes,rootId,{...options,scan});
  last={rootId,observedAt:options.observedAt,parts,result};
  return result;
 };
}

export const ROSTER_SIZE=roster.length;
