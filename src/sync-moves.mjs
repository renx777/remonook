// Block moves inside one rich-text CRDT (docs/SYNC.md "Moved blocks").
//
// A Page body is one Y.Text. Moving a paragraph deletes its characters and inserts a copy, so an
// edit made concurrently on another device stays anchored to the deleted original and surfaces
// next to whichever text now surrounds those tombstones. Two parts repair this automatically:
//
// 1. The device that moves blocks records each move in the bucket's `moves` map: the CRDT ids of
//    the original characters and of their copy, in the same order. Older apps ignore the map.
// 2. A device that receives a move it had not seen yet relocates its own concurrent work:
//    - its characters typed inside the original are deleted there and typed again after the
//      matching character of the copy;
//    - characters of the original that were already deleted on this device are deleted in the copy.
//    Only the author relocates its own characters, so a relocation is never applied twice.
//    Deletions are idempotent, so any device that saw them first may repeat them.
//
// Moves are detected only when a save is a pure reordering of blank-line separated blocks.
// Saves that also change text keep the ordinary character diff.
import * as Y from 'yjs';

export const MOVES='moves';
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
const expand=runs=>runs.flatMap(([client,clock,length])=>Array.from({length},(_,i)=>key(client,clock+i)));

/**
 * Applies a pure block reordering of `type` (currently `old`) to reach `next` as explicit block
 * moves, and records each move. Returns false when the change is not a pure reordering.
 */
export function applyBlockMoves(type,old,next){
 const plan=blockPermutation(old,next);if(!plan||type.toString()!==old)return false;
 const {blocks,identity,moved}=plan,doc=type.doc,moves=doc.getMap(MOVES);
 let order=blocks.map((_,i)=>i);
 const offset=pos=>order.slice(0,pos).reduce((s,i)=>s+blocks[i].length+SEP.length,0);
 for(const j of moved){
  const id=identity[j],text=blocks[id],from=order.indexOf(id),start=offset(from);
  const source=idRuns(type,start,text.length),sourceSep=from>0?idRuns(type,start-SEP.length,SEP.length):idRuns(type,start+text.length,SEP.length);
  if(from>0)type.delete(start-SEP.length,text.length+SEP.length);else type.delete(0,text.length+SEP.length);
  order.splice(from,1);
  const before=j>0?order.indexOf(identity[j-1]):-1;let at;
  let targetSep;
  if(before>=0){at=offset(before)+blocks[order[before]].length;type.insert(at,SEP+text);targetSep=idRuns(type,at,SEP.length);at+=SEP.length;}
  else{at=0;type.insert(0,text+SEP);targetSep=idRuns(type,text.length,SEP.length);}
  order.splice(before+1,0,id);
  const target=idRuns(type,at,text.length);
  if(text.length)moves.set(crypto.randomUUID(),{text:textName(type),source,target,sourceSep,targetSep});
 }
 return true;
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
   out.push({id,client:item.id.client,deleted:item.deleted,text:str[i]??'',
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
 * Relocates this device's concurrent work after moves arrive. `before` and `after` are the
 * bucket's Y.Docs before and after merging received updates; `own` are this device's client ids.
 * Edits are written into `after` with its current clientID. Returns true when anything changed.
 */
export function relocateMovedEdits(before,after,own){
 const known=before.getMap(MOVES),arrived=[...after.getMap(MOVES)].filter(([k])=>!known.has(k)).map(([,v])=>v);
 if(!arrived.length)return false;
 const mine=new Set(own);let changed=false;
 after.transact(()=>{
  for(const move of arrived){
   if(!move||typeof move.text!=='string'||!after.share.has(move.text))continue;
   const source=expand(move.source||[]),target=expand(move.target||[]);if(!source.length||source.length!==target.length)continue;
   const sourceAt=new Map(source.map((id,i)=>[id,i])),type=after.getText(move.text),prior=chars(before.getText(move.text));
   // Characters of the original deleted here before the move arrived: delete them in the copy.
   const gone=new Set(prior.filter(c=>c.deleted&&sourceAt.has(c.id)).map(c=>c.id));
   // This device's characters typed into the original (linked to it, or to such characters).
   const orphan=new Set();let grew=true;
   while(grew){grew=false;for(const c of prior)if(!orphan.has(c.id)&&mine.has(c.client)&&!sourceAt.has(c.id)&&[c.origin,c.right].some(x=>x&&(sourceAt.has(x)||orphan.has(x)))){orphan.add(c.id);grew=true;}}
   let current=chars(type);
   // Runs of this device's live characters, each kept after the copy of the source
   // character that preceded it (or before the copy's start).
   const runs=[];let anchor=null,open=null;
   for(const c of prior){
    if(sourceAt.has(c.id)){anchor=target[sourceAt.get(c.id)];open=null;continue;}
    if(!orphan.has(c.id)||c.deleted||indexOf(current,c.id)===null)continue;
    if(!open){open={anchor,ids:[],text:''};runs.push(open);}
    open.ids.push(c.id);open.text+=c.text;
   }
   const sepSource=expand(move.sourceSep||[]),sepTarget=expand(move.targetSep||[]),deletedIds=new Set(prior.filter(c=>c.deleted).map(c=>c.id));
   const wholeBlock=gone.size===source.length&&sepSource.length===sepTarget.length&&sepSource.every(id=>deletedIds.has(id));
   const doomed=[...target.filter((_,i)=>gone.has(source[i])),...(wholeBlock?sepTarget:[]),...runs.flatMap(r=>r.ids)].map(id=>indexOf(current,id)).filter(i=>i!==null).sort((x,y)=>y-x);
   for(const at of new Set(doomed)){type.delete(at,1);changed=true;}
   for(const run of runs){
    current=chars(type);
    const at=run.anchor?indexAfter(current,run.anchor):indexBefore(current,target[0]);
    if(at!==null){type.insert(at,run.text);changed=true;}
   }
  }
 },'relocate-moved-edits');
 return changed;
}
