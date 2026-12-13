// Block moves inside one rich-text CRDT (docs/SYNC.md "Moved blocks").
//
// A Page body is one Y.Text. Moving a paragraph deletes its characters and inserts a copy, so an
// edit made concurrently on another device stays anchored to the deleted original and surfaces
// next to whichever text now surrounds those tombstones. Two parts repair this automatically:
//
// 1. The device that moves blocks records each move in the bucket's `moves` map: the CRDT ids of
//    the original characters and of their copy, in the same order, and the mover's state vector
//    for the clients of that text (what it had seen). Older apps ignore the map.
// 2. A device that receives moves it had not seen relocates its own concurrent work. Every
//    recorded move maps original characters to copies; chains are followed to the live copy.
//    - Its characters the mover had not seen, typed against an original, are deleted there and
//      typed again after the final copy. The relocation is itself recorded as a move.
//    - Characters of an original that it had deleted, other than by a known move, are deleted
//      in the copy.
//    - When two moves copied the same characters, the move with the smaller key wins on every
//      device: the other copy is deleted and edits typed into it follow the winner.
//    Only the author relocates its own characters, so a relocation is never applied twice.
//    Deletions are idempotent, so any device may repeat them.
//
// Moves are detected only when a save is a pure reordering of blank-line separated blocks.
// Saves that also change text keep the ordinary character diff. Each text keeps its newest
// MAX_MOVES records; an edit older than those keeps the previous, unrelocated result.
import * as Y from 'yjs';

export const MOVES='moves';
export const MAX_MOVES=64;
const SEP='\n\n',MAX_BLOCKS=1500; // keeps the block LCS table small
const key=(client,clock)=>client+':'+clock;

/** When `next` only reorders the blocks of `old`: the old blocks, the old block shown at each new
 position (`identity`) and the new positions of moved blocks. Otherwise null. */
export function blockPermutation(old,next){
 if(old===next||!old.includes(SEP))return null;
 const a=old.split(SEP),b=next.split(SEP);
 if(a.length!==b.length||a.length<2||a.length>MAX_BLOCKS)return null;
 const sorted=x=>[...x].sort().join('\u0000');if(sorted(a)!==sorted(b))return null;
 // Longest common subsequence of blocks: those stay; every other block moved.
 const n=a.length,m=b.length,L=Array.from({length:n+1},()=>new Uint32Array(m+1));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const identity=new Array(m).fill(-1),used=new Set();
 for(let i=0,j=0;i<n&&j<m;){if(a[i]===b[j]){identity[j]=i;used.add(i);i++;j++;}else if(L[i+1][j]>=L[i][j+1])i++;else j++;}
 const moved=[];
 for(let j=0;j<m;j++)if(identity[j]<0){const i=a.findIndex((t,k)=>t===b[j]&&!used.has(k));used.add(i);identity[j]=i;moved.push(j);}
 return moved.length?{blocks:a,identity,moved}:null;
}

/** Live character ids of `type` in [start, start+length), as runs [client, clock, length]. */
function idRuns(type,start,length){
 const out=[];let index=0,item=type._start;const end=start+length;
 for(;item&&index<end;item=item.right){
  if(item.deleted||!item.countable)continue;
  const from=Math.max(start,index),to=Math.min(end,index+item.length);
  if(from<to){const client=item.id.client,clock=item.id.clock+from-index,last=out.at(-1);
   if(last&&last[0]===client&&last[1]+last[2]===clock)last[2]+=to-from;else out.push([client,clock,to-from]);}
  index+=item.length;
 }
 return out;
}
function compress(ids){const out=[];for(const [client,clock] of ids.map(id=>id.split(':').map(Number))){const last=out.at(-1);if(last&&last[0]===client&&last[1]+last[2]===clock)last[2]++;else out.push([client,clock,1]);}return out;}
const expand=runs=>runs.flatMap(([client,clock,length])=>Array.from({length},(_,i)=>key(client,clock+i)));

/**
 * Applies a pure block reordering of `type` (currently `old`) to reach `next` as explicit block
 * moves, and records each move. Returns false when the change is not a pure reordering.
 */
export function applyBlockMoves(type,old,next){
 const plan=blockPermutation(old,next);if(!plan||type.toString()!==old)return false;
 const {blocks,identity,moved}=plan,doc=type.doc;
 let order=blocks.map((_,i)=>i);
 const offset=pos=>order.slice(0,pos).reduce((s,i)=>s+blocks[i].length+SEP.length,0);
 for(const j of moved){
  const id=identity[j],text=blocks[id],from=order.indexOf(id),start=offset(from);
  const seen=knowledge(type),source=idRuns(type,start,text.length),sourceSep=from>0?idRuns(type,start-SEP.length,SEP.length):idRuns(type,start+text.length,SEP.length);
  if(from>0)type.delete(start-SEP.length,text.length+SEP.length);else type.delete(0,text.length+SEP.length);
  order.splice(from,1);
  const before=j>0?order.indexOf(identity[j-1]):-1;let at;
  let targetSep;
  if(before>=0){at=offset(before)+blocks[order[before]].length;type.insert(at,SEP+text);targetSep=idRuns(type,at,SEP.length);at+=SEP.length;}
  else{at=0;type.insert(0,text+SEP);targetSep=idRuns(type,text.length,SEP.length);}
  order.splice(before+1,0,id);
  const target=idRuns(type,at,text.length);
  if(text.length)recordMove(type,{source,target,sourceSep,targetSep,seen});
 }
 return true;
}
/** The document's state for every client with characters in `type`: what a move had seen. */
function knowledge(type){
 const out={};for(let item=type._start;item;item=item.right)out[item.id.client]??=Y.getState(type.doc.store,item.id.client);
 return out;
}
function recordMove(type,move){
 const name=textName(type),moves=type.doc.getMap(MOVES);
 moves.set(crypto.randomUUID(),{text:name,at:Date.now(),...move});
 const mine=[...moves].filter(([,m])=>m?.text===name).sort((a,b)=>(a[1].at||0)-(b[1].at||0)||(a[0]<b[0]?-1:1));
 for(const [k] of mine.slice(0,Math.max(0,mine.length-MAX_MOVES)))moves.delete(k);
}
function textName(type){for(const [name,t] of type.doc.share)if(t===type)return name;throw Error('Unnamed text');}

/** Characters of `type` in list order with their CRDT links. */
function chars(type){
 const out=[];
 for(let item=type._start;item;item=item.right){
  // Deleted characters may be stored as ContentDeleted, which is not countable but keeps ids.
  if(!item.countable&&!(item.deleted&&item.content instanceof Y.ContentDeleted))continue;
  const str=item.content.str??'';
  for(let i=0;i<item.length;i++){
   const id=key(item.id.client,item.id.clock+i);
   out.push({id,client:item.id.client,clock:item.id.clock+i,deleted:item.deleted,text:str[i]??'',
    origin:i?key(item.id.client,item.id.clock+i-1):item.origin&&key(item.origin.client,item.origin.clock),
    right:item.rightOrigin&&key(item.rightOrigin.client,item.rightOrigin.clock)});
  }
 }
 return out;
}
/** Live index just after character `id` (or of the place where it was deleted). */
function indexAfter(list,id){let index=0;for(const c of list){if(!c.deleted)index++;if(c.id===id)return index;}return null;}
function indexBefore(list,id){let index=0;for(const c of list){if(c.id===id)return index;if(!c.deleted)index++;}return null;}
function indexOf(list,id){let index=0;for(const c of list){if(c.id===id)return c.deleted?null:index;if(!c.deleted)index++;}return null;}

/**
 * Relocates this device's concurrent work after moves arrive. `before` is this device's own
 * knowledge (its document before merging, or its local copy), `after` the merged bucket;
 * `own` are this device's client ids. Edits are written into `after` with its clientID, which
 * must not be a client id that `before` can still write with. Returns true when anything changed.
 */
export function relocateMovedEdits(before,after,own){
 const known=before.getMap(MOVES),all=[...after.getMap(MOVES)].filter(([,m])=>m&&typeof m.text==='string'&&after.share.has(m.text));
 const arrived=new Set(all.filter(([k])=>!known.has(k)).map(([k])=>k));
 if(!arrived.size)return false;
 const mine=new Set(own);let changed=false;
 after.transact(()=>{
  for(const name of new Set(all.filter(([k])=>arrived.has(k)).map(([,m])=>m.text))){
   if(relocateText(name,all.filter(([,m])=>m.text===name).sort((a,b)=>a[0]<b[0]?-1:1),arrived,known,before,after,mine))changed=true;
  }
 },'relocate-moved-edits');
 return changed;
}
function relocateText(name,moves,arrived,known,before,after,mine){
 const type=after.getText(name),prior=chars(before.getText(name));let current=chars(type),changed=false;
 // Original → copy for every recorded move. A character copied by two moves goes to the
 // smaller key's copy; the larger key's copy maps onto it and is deleted.
 const map=new Map(),sourceOf=new Map(),created=new Set(),doomed=new Set(),seps=[];
 for(const [k,m] of moves){
  const source=expand(m.source||[]),target=expand(m.target||[]);if(source.length!==target.length)continue;
  const sepSource=expand(m.sourceSep||[]),sepTarget=expand(m.targetSep||[]);
  for(const id of [...target,...sepTarget])created.add(id);
  let lost=0;
  source.forEach((id,i)=>{
   const winner=sourceOf.get(id);
   if(winner){lost++;map.set(target[i],{to:map.get(id).to,key:winner});doomed.add(target[i]);}
   else{sourceOf.set(id,k);map.set(id,{to:target[i],key:k});}
  });
  if(lost&&lost===source.length)for(const id of sepTarget)doomed.add(id);
  else if(sepSource.length===sepTarget.length)seps.push({key:k,source,sepSource,sepTarget});
 }
 const final=id=>{for(let n=0;map.has(id)&&n<=moves.length;n++)id=map.get(id).to;return id;};
 const seen=k=>moves.find(([x])=>x===k)?.[1].seen||{};
 // Deleted here other than by a move this device knows: repeat in the copy.
 const knownSource=new Set();for(const [k,m] of moves)if(known.has(k))for(const id of expand(m.source||[]))knownSource.add(id);
 const deletedHere=new Set(prior.filter(c=>c.deleted&&!knownSource.has(c.id)).map(c=>c.id));
 // Only for block moves: a relocation deletes its own originals, and its update can arrive
 // (as pending structs) after those deletions.
 const relocation=new Set(moves.filter(([,m])=>m.kind==='relocate').map(([k])=>k));
 for(const [id,{key}] of map)if(arrived.has(key)&&!relocation.has(key)&&deletedHere.has(id))doomed.add(final(id));
 for(const s of seps)if(arrived.has(s.key)&&s.source.every(id=>deletedHere.has(id))&&s.sepSource.every(id=>deletedHere.has(id)))for(const id of s.sepTarget)doomed.add(id);
 // This device's characters the mover had not seen, typed against a moved original.
 const live=new Set(current.filter(c=>!c.deleted).map(c=>c.id)),orphan=new Set();
 const unseen=(c,x)=>{const m=map.get(x);return m&&arrived.has(m.key)&&c.clock>=(seen(m.key)[c.client]??0);};
 for(let grew=true;grew;){grew=false;for(const c of prior)if(!orphan.has(c.id)&&mine.has(c.client)&&!c.deleted&&live.has(c.id)&&!map.has(c.id)&&!created.has(c.id)&&[c.origin,c.right].some(x=>x&&(orphan.has(x)||unseen(c,x)))){orphan.add(c.id);grew=true;}}
 const runs=[];let anchor=null,open=null;
 for(const c of prior){
  if(map.has(c.id)){anchor=c.id;if(open&&!open.next)open.next=c.id;open=null;continue;}
  if(orphan.has(c.id)){if(!open){open={anchor,ids:[],text:''};runs.push(open);}open.ids.push(c.id);open.text+=c.text;continue;}
  if(!c.deleted){anchor=null;if(open&&!open.next)open.next=null;open=null;}
 }
 const gone=[...doomed,...runs.flatMap(r=>r.ids)].map(id=>indexOf(current,id)).filter(i=>i!==null);
 for(const at of [...new Set(gone)].sort((x,y)=>y-x)){type.delete(at,1);changed=true;}
 for(const run of runs){
  current=chars(type);
  const at=run.anchor?indexAfter(current,final(run.anchor)):run.next?indexBefore(current,final(run.next)):null;
  if(at===null)continue;
  const seen=knowledge(type);type.insert(at,run.text);changed=true;
  recordMove(type,{kind:'relocate',source:compress(run.ids),target:idRuns(type,at,run.text.length),seen});
 }
 return changed;
}
