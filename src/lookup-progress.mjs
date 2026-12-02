import {contentIndex,contentEditChanges} from './content-index.mjs';
// Episode and track lists for lookup notes (see docs/LOOKUP.md, "Episode and track lists").
//
//   Breaking Bad                 ← the lookup note (a child of a TV collection)
//     Traits
//       Watched: 3/62            ← kept in step with the checkboxes below
//     Season 1                   ← a container: "Season N", "Specials", "Episodes", "Tracks" or "Disc N"
//       [x] S1E1 · Pilot · 20 Jan 2008
//
// Lists are plain bullets, so they can be edited, moved or deleted like any note. Refreshing only appends
// missing items, matched by the text before the first " · ", so ticks and notes under an episode survive.
// Their checkboxes stay off the Tasks page, like checkboxes inside a Traits block.
import {bullet,index,uuid} from './domain.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {noteTrait,setNoteTrait,traitView,isTraitsBlock,parseTraitRow} from './traits-block.mjs';

/** Kinds with lists, the Trait that counts ticked items, and the opt-in label shown in the sheets. */
export const PROGRESS={
 tv:{trait:'Watched',list:'episode list',tag:'tvsearch',recipe:'tv'},
 anime:{trait:'Watched',list:'episode list',tag:'animesearch',recipe:'anime'},
 podcast:{trait:'Listened',list:'episode list',tag:'podcastsearch',recipe:'podcast'},
 album:{trait:'Listened',list:'track list',tag:'musicsearch',recipe:'album'},
};
const CONTAINER=/^(Season \d+|Specials|Episodes|Tracks|Disc \d+)$/;
export const isListContainer=text=>CONTAINER.test(String(text||'').trim());
/** The key that identifies an item across refreshes: the text before the first " · ". */
export const itemKey=text=>String(text||'').split(' · ')[0].trim().toLocaleLowerCase();

function progressKind(doc,collection){
 if(!collection)return null;const t=String(collection.text||'').toLowerCase();
 for(const [kind,p] of Object.entries(PROGRESS))if(new RegExp(`(?:^|\\s)#${p.tag}(?=$|\\s|[.,!?])`).test(t))return kind;
 let recipe='';try{recipe=traitView(doc,collection.id).recipe;}catch{}
 return Object.entries(PROGRESS).find(([,p])=>p.recipe===recipe)?.[0]||null;
}
/** Which lookup note (and kind) a list container belongs to, or null when it is just a note called "Season 1". */
function ownerOf(doc,idx,container,kinds){
 if(!container||!isListContainer(container.text))return null;const owner=idx.byId.get(container.parentId);if(!owner)return null;
 const collection=idx.byId.get(owner.parentId);if(!collection)return null;
 if(!kinds.has(collection.id))kinds.set(collection.id,progressKind(doc,collection));const kind=kinds.get(collection.id);
 return kind?{owner,kind}:null;
}

/** The list kind (tv, anime, podcast, album) of a note inside a lookup collection, or null. */
export function listKindOf(doc,noteId){const idx=index(doc.tables.bullets),note=idx.byId.get(noteId);return note?progressKind(doc,idx.byId.get(note.parentId)):null;}
/** Ticked and total items under a note's list containers. */
export function listProgress(doc,noteId,idx=index(doc.tables.bullets)){
 let done=0,total=0;
 for(const c of idx.children.get(noteId)||[])if(isListContainer(c.text))for(const item of idx.children.get(c.id)||[])if(item.taskState!=='NONE'){total++;if(item.taskState==='DONE')done++;}
 return {done,total};
}
/** Sets Watched/Listened to "done/total" when it differs (and only when the note has a list). */
export function updateProgressTrait(doc,noteId,kind,make=uuid){
 const p=PROGRESS[kind];if(!p)return doc;const {done,total}=listProgress(doc,noteId);if(!total)return doc;
 const value=`${done}/${total}`;return noteTrait(doc,noteId,p.trait)===value?doc:setNoteTrait(doc,noteId,p.trait,value,make);
}

/**
 * Adds a fetched list under a note. groups: [{name:'Season 1', items:[{text:'S1E1 · Pilot · 20 Jan 2008'}]}].
 * Existing containers and items are kept as they are; only missing ones are appended. Returns {doc, added}.
 */
export function mergeList(doc,noteId,kind,groups,make=uuid){
 let nodes=[...doc.tables.bullets],added=0;const idx=index(nodes),kids=idx.children.get(noteId)||[];
 let position=kids.reduce((m,n)=>Math.max(m,n.position),-1)+1;
 for(const g of groups||[]){
  if(!g?.name||!isListContainer(g.name)||!g.items?.length)continue;
  let container=kids.find(n=>n.text.trim()===g.name);
  if(!container){container=bullet(make(),{parentId:noteId,position:position++,text:g.name,collapsed:true});nodes.push(container);}
  const items=nodes.filter(n=>n.parentId===container.id),have=new Set(items.map(n=>itemKey(n.text)));
  let at=items.reduce((m,n)=>Math.max(m,n.position),-1)+1;
  for(const item of g.items){const key=itemKey(item.text);if(!key||have.has(key))continue;have.add(key);
   nodes.push(bullet(make(),{parentId:container.id,position:at++,text:String(item.text).trim(),taskState:'TODO'}));added++;}
 }
 const next=added||nodes.length!==doc.tables.bullets.length?withNodes(doc,nodes):doc;
 return {doc:updateProgressTrait(next,noteId,kind,make),added};
}

/** Ids of list items whose checkboxes should stay off the Tasks page, calendar and reminders. */
export function listItemIds(doc){
 const nodes=doc.tables.bullets,out=new Set();if(!nodes.some(n=>isListContainer(n.text)))return out;
 const idx=index(nodes),kinds=new Map();
 for(const c of nodes)if(isListContainer(c.text)&&ownerOf(doc,idx,c,kinds))for(const item of idx.children.get(c.id)||[])out.add(item.id);
 return out;
}

/**
 * Runs on every local edit: when a list item is ticked, added, moved or removed (or a whole season is),
 * its note's Watched/Listened Trait is recounted. Cheap when nothing relevant changed.
 */
export function syncListProgress(prev,next,make=uuid){
 const before=prev?.tables?.bullets,after=next?.tables?.bullets;if(!before||!after||before===after)return next;
 const content=contentEditChanges(before,after),old=content?null:new Set(before);
 const changed=content||after.filter(n=>!old.has(n));
 if(!changed.length&&before.length===after.length)return next;
 const slots=content?contentIndex(after).slots:null;
 const was=slots?null:new Map(before.map(n=>[n.id,n])),now=slots?null:new Map(after.map(n=>[n.id,n]));
 const candidates=new Set();
 // A note is a candidate when a list item or container under it changed, now or before the edit.
 const note=(node,byId)=>{if(!node)return;if(isListContainer(node.text))candidates.add(node.parentId);const p=byId(node.parentId);if(p&&isListContainer(p.text))candidates.add(p.parentId);};
 const prevById=id=>slots?(slots.has(id)?before[slots.get(id)]:undefined):was.get(id);
 const nowById=id=>slots?(slots.has(id)?after[slots.get(id)]:undefined):now.get(id)||was.get(id);
 // YouTube playlists (and any collection that keeps a Watched count from its items' Status Trait):
 // a changed, added or removed Status row two levels below an item marks the collection.
 const statusOwners=new Set();
 const status=(node,byId)=>{if(!node||parseTraitRow(node.text)?.key.toLocaleLowerCase()!=='status')return;const block=byId(node.parentId);if(!isTraitsBlock(block))return;const item=byId(block.parentId);if(item?.parentId)statusOwners.add(item.parentId);};
 for(const n of changed){note(n,nowById);status(n,nowById);const w=prevById(n.id);if(w&&(w.parentId!==n.parentId||w.text!==n.text)){note(w,prevById);status(w,prevById);}}
 if(before.length>after.length)for(const n of before)if(!now.has(n.id)){note(n,prevById);status(n,prevById);}
 if(!candidates.size&&!statusOwners.size)return next;
 let counted=next;for(const id of statusOwners)if(noteTrait(counted,id,'Watched')!=null)counted=recountStatus(counted,id,make);
 if(!candidates.size)return counted;next=counted;
 const idx=index(after),kinds=new Map();let doc=next;
 for(const id of candidates){const owner=idx.byId.get(id),collection=owner&&idx.byId.get(owner.parentId);if(!collection)continue;
  if(!kinds.has(collection.id))kinds.set(collection.id,progressKind(next,collection));const kind=kinds.get(collection.id);
  if(kind)doc=recount(doc,id,kind,make);}
 return doc;
}
/** Like updateProgressTrait, but also clears the count to 0/0 when every item was removed. */
function recount(doc,noteId,kind,make){
 const p=PROGRESS[kind],{done,total}=listProgress(doc,noteId),current=noteTrait(doc,noteId,p.trait);
 if(!total&&current==null)return doc;const value=`${done}/${total}`;
 return current===value?doc:setNoteTrait(doc,noteId,p.trait,value,make);
}

/** Items directly under a collection, without its own Traits block. */
const itemsOf=(doc,id,idx=index(doc.tables.bullets))=>(idx.children.get(id)||[]).filter(n=>!isTraitsBlock(n));
/** Watched: done/total for a collection whose items carry Status (YouTube playlists). Only collections
 * that already keep a Watched Trait are maintained, so ordinary collections are never given one. */
export const isWatchedStatus=value=>['watched','done','finished'].includes(String(value||'').trim().toLocaleLowerCase());
export function statusProgress(doc,id){
 const idx=index(doc.tables.bullets),items=itemsOf(doc,id,idx);
 const done=items.filter(item=>isWatchedStatus(noteTrait(doc,item.id,'Status'))).length;
 return {done,total:items.length};
}
export function recountStatus(doc,id,make=uuid){const {done,total}=statusProgress(doc,id),value=`${done}/${total}`;return noteTrait(doc,id,'Watched')===value?doc:setNoteTrait(doc,id,'Watched',value,make);}
