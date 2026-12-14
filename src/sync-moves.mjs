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
   const entries=all.filter(([,m])=>m.text===name).sort((a,b)=>a[0]<b[0]?-1:1);
   if(relocateText(name,entries.filter(([,m])=>m.kind!=='sep'),arrived,known,before,after,mine))changed=true;
   if(repairBreaks(after.getText(name),[...after.getMap(MOVES)].filter(([,m])=>m?.text===name)))changed=true;
   const latest=[...after.getMap(MOVES)].filter(([,m])=>m?.text===name).sort((a,b)=>a[0]<b[0]?-1:1);
   if(fixTies(after.getText(name),latest,new Set(latest.filter(([k])=>!known.has(k)).map(([k])=>k)),chars(before.getText(name)),mine)){
    changed=true;
    // Joining text back can leave two breaks where one was needed.
    repairBreaks(after.getText(name),[...after.getMap(MOVES)].filter(([,m])=>m?.text===name));
   }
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
  if(m.kind!=='relocate')for(const id of [...target,...sepTarget])created.add(id);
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
  if(orphan.has(c.id)){
   // The run's first character says which side it was typed on: after its left neighbour
   // (continuing that text) or, linked only on the right, before the text that follows.
   if(!open){const left=map.has(c.origin)||orphan.has(c.origin);open={anchor:left?anchor:null,ids:[],text:'',next:left?undefined:(map.has(c.right)?c.right:undefined)};runs.push(open);}
   open.ids.push(c.id);open.text+=c.text;continue;
  }
  if(!c.deleted){anchor=null;if(open&&!open.next)open.next=null;open=null;}
 }
 const gone=[...doomed,...runs.flatMap(r=>r.ids)].map(id=>indexOf(current,id)).filter(i=>i!==null);
 for(const at of [...new Set(gone)].sort((x,y)=>y-x)){type.delete(at,1);changed=true;}
 for(const run of runs){
  current=chars(type);
  const at=run.anchor?indexAfter(current,final(run.anchor)):run.next?indexBefore(current,final(run.next)):null;
  if(at===null)continue;
  const seen=knowledge(type);type.insert(at,run.text);changed=true;
  recordMove(type,{kind:'relocate',after:!!run.anchor,source:compress(run.ids),target:idRuns(type,at,run.text.length),seen});
 }
 return changed;
}
// A copy is inserted at a block boundary. Text this device typed at the same CRDT position
// without seeing the move (appending to the block before, or prefixing the block after) ties
// with the copy, and the tie is broken by client id. Put such text back on its block's side:
// before the copy when it continued a block, after the copy when it started one.
function fixTies(type,moves,arrived,prior,mine){
 const inPrior=new Map(prior.map(c=>[c.id,c])),units=[],unitIds=new Set();
 for(const [k,m] of moves){
  if(m.kind==='relocate')continue;
  const ids=new Set(expand(m.kind==='sep'?m.ids||[]:[...(m.target||[]),...(m.targetSep||[])]));
  for(const id of ids)unitIds.add(id);
  if(arrived.has(k)&&ids.size)units.push({ids,seen:m.seen||{}});
 }
 let changed=false;
 // Relocated text that a newly arrived paragraph break separated from the paragraph it joins
 // (the break was placed without seeing it) is joined back across that break.
 const arrivedBreaks=new Set(units.flatMap(u=>[...u.ids]));
 const trailing=new Set(),leading=new Set();
 for(const [,m] of moves)if(m.kind==='relocate')for(const id of expand(m.target||[]))(m.after===false?leading:trailing).add(id);
 for(const side of ['after','before']){
  const set=side==='after'?trailing:leading,shown=chars(type).filter(c=>!c.deleted);
  const step=side==='after'?-1:1,order=side==='after'?shown.map((_,i)=>i):shown.map((_,i)=>shown.length-1-i);
  for(const i of order){
   const c=shown[i];if(!set.has(c.id)||!mine.has(c.client)||!inPrior.has(c.id))continue;
   const n=shown[i+step];if(!n||set.has(n.id)||n.text!=='\n')continue;
   let j=i+step,hit=false;while(shown[j]&&shown[j].text==='\n'){if(arrivedBreaks.has(shown[j].id))hit=true;j+=step;}
   if(!hit||!shown[j])continue;
   const run=[c];for(let k=i-step;shown[k]&&set.has(shown[k].id);k-=step)run.push(shown[k]);
   if(side==='after')run.sort((a,b)=>shown.indexOf(a)-shown.indexOf(b));else run.sort((a,b)=>shown.indexOf(a)-shown.indexOf(b));
   const all=chars(type),ids=run.map(x=>x.id),str=run.map(x=>x.text).join(''),target=shown[j].id;
   for(const k of ids.map(id=>indexOf(all,id)).sort((a,b)=>b-a))type.delete(k,1);
   const now=chars(type),pos=side==='after'?indexAfter(now,target):indexBefore(now,target);
   const seen=knowledge(type);type.insert(pos,str);changed=true;
   recordMove(type,{kind:'relocate',after:side==='after',source:compress(ids),target:idRuns(type,pos,str.length),seen});
   break;
  }
 }
 for(const unit of units){
  const current=chars(type),at=new Map(current.map((c,i)=>[c.id,i]));
  // A deleted copy (a duplicate move's loser) still decides where tied text and later copies sit.
  const members=current.filter(c=>unit.ids.has(c.id));if(!members.length)continue;
  const first=members[0],lastUnit=members.at(-1),o=first.origin;
  const text=o&&(inPrior.get(o)?.text||current[at.get(o)]?.text);
  const continues=!!o&&text!=='\n';
  for(const c of current){
   if(c.deleted||unitIds.has(c.id)||!mine.has(c.client)||!inPrior.has(c.id)||c.clock<(unit.seen[c.client]??0))continue;
   // Typed between the copy's left neighbour and the copy, but shown on the copy's far side.
   const from=c.origin?at.get(c.origin)??-2:-1,lo=o?at.get(o)??-2:-1,to=c.right?at.get(c.right)??-2:current.length;
   if(from<lo)continue;
   const wrong=continues?from<at.get(first.id)&&at.get(c.id)>at.get(lastUnit.id):at.get(c.id)<at.get(first.id)&&to>at.get(lastUnit.id);
   if(!wrong)continue;
   // The tied text and what this device typed after it in the same place.
   const run=[c];for(let i=at.get(c.id)+1;i<current.length;i++){const n=current[i];if(n.deleted||n.origin!==run.at(-1).id||!mine.has(n.client))break;run.push(n);}
   const ids=run.map(x=>x.id),str=run.map(x=>x.text).join('');
   for(const i of run.map(x=>indexOf(current,x.id)).sort((a,b)=>b-a))type.delete(i,1);
   const now=chars(type),pos=continues?indexAfter(now,o):indexAfter(now,lastUnit.id);
   if(pos===null)continue;
   const seen=knowledge(type);type.insert(pos,str);changed=true;
   recordMove(type,{kind:'relocate',after:continues,source:compress(ids),target:idRuns(type,pos,str.length),seen});
   break;
  }
 }
 return changed;
}

// ── Paragraph breaks after competing moves ────────────────────────────────────────────────
// Each move deletes one separator with its block and inserts one with the copy. Competing moves
// can delete both separators of a boundary (fusing two paragraphs) or leave two. Every device
// repairs the same boundaries the same way: a missing break is inserted as a CRDT item whose id,
// position and content derive only from its neighbours, so copies from several devices are one
// item; surplus breaks are removed only among those that moves created. Boundaries that no move
// touched, and so any blank lines the writer chose, are left alone.
function fnv(text){let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0)||1;}
function repairBreaks(type,entries){
 const doc=type.doc,moves=doc.getMap(MOVES),name=textName(type),touched=new Set(),created=new Set(),vacated=new Set(),trails=new Set(),leads=new Set(),units=[];
 for(const [,m] of entries){
  if(m.kind==='sep'){for(const id of expand(m.ids||[])){touched.add(id);created.add(id);}continue;}
  if(m.kind==='relocate'){for(const id of expand(m.target||[]))(m.after===false?leads:trails).add(id);continue;}
  for(const id of expand(m.sourceSep||[])){touched.add(id);vacated.add(id);}
  for(const id of expand(m.source||[]))vacated.add(id);
  for(const id of expand(m.target||[]))vacated.add(id);
  units.push(new Set(expand(m.target||[])));
  for(const id of expand(m.targetSep||[])){touched.add(id);created.add(id);vacated.add(id);}
 }
 if(!touched.size)return false;
 const full=chars(type),ops=[];let index=0,p=null,last=null,breaks=[],hit=false;
 // Paragraph edges of moved copies: only these can have lost the break before or after them.
 const starts=new Set(),ends=new Set();
 for(const unit of units){const live=full.filter(c=>!c.deleted&&unit.has(c.id));if(live.length){starts.add(live[0].id);ends.add(live.at(-1).id);}}
 // Relocated text extends the paragraph edge it is joined to.
 const shown=full.filter(c=>!c.deleted);
 for(let i=1;i<shown.length;i++)if(trails.has(shown[i].id)&&ends.has(shown[i-1].id)){ends.delete(shown[i-1].id);ends.add(shown[i].id);}
 for(let i=shown.length-2;i>=0;i--)if(leads.has(shown[i].id)&&starts.has(shown[i+1].id)){starts.delete(shown[i+1].id);starts.add(shown[i].id);}
 // A surviving break is surplus-eligible if moves created it or it borders a moved block's
 // vacated place (an original separator left behind). Others are the writer's own spacing.
 const spare=b=>created.has(b.id)||b.byVacated;
 const order=(a,b)=>(created.has(b.id)-created.has(a.id))||(a.id<b.id?1:-1);
 const close=q=>{
  if(hit){
   const keep=p&&q?2:0,removable=breaks.filter(spare).sort(order);
   // Relocated text stays joined to the paragraph it was typed in, on the side it was typed.
   if(breaks.length<keep){if(!trails.has(q.id)&&!leads.has(p.id)&&(ends.has(p.id)||starts.has(q.id)))ops.push({insert:'\n'.repeat(keep-breaks.length),origin:last.id,right:q.id});}
   else ops.push(...removable.slice(0,breaks.length-keep).map(b=>({remove:b.index})));
  }
  breaks=[];hit=false;
 };
 full.forEach((c,i)=>{
  if(touched.has(c.id))hit=true;
  if(c.deleted)return;
  if(c.text==='\n'){breaks.push({id:c.id,index,byVacated:[-1,1].some(d=>{let j=i+d;while(full[j]&&!full[j].deleted&&full[j].text==='\n')j+=d;return full[j]?.deleted&&vacated.has(full[j].id);})});last=c;}
  // Relocated text joined straight onto a paragraph end carries that boundary forward.
  else if(trails.has(c.id)&&!breaks.length&&p){p=c;last=c;}
  else{close(c);p=c;last=c;}
  index++;
 });
 close(null);
 if(!ops.length)return false;
 for(const op of ops.filter(o=>'remove' in o).sort((a,b)=>b.remove-a.remove))type.delete(op.remove,1);
 doc.transact(tr=>{for(const op of ops.filter(o=>o.insert)){
  let client;for(let g=0;;g++){client=fnv(`${op.origin}|${op.right}|${op.insert.length}|${g}`);if(!doc.store.clients.has(client))break;}
  const [oc,ok]=op.origin.split(':').map(Number),[rc,rk]=op.right.split(':').map(Number);
  const left=Y.getItemCleanEnd(tr,doc.store,Y.createID(oc,ok)),right=Y.getItemCleanStart(tr,Y.createID(rc,rk));
  new Y.Item(Y.createID(client,0),left,left.lastId,right,right.id,type,null,new Y.ContentString(op.insert)).integrate(tr,0);
  moves.set('sep:'+client,{text:name,kind:'sep',at:0,ids:[[client,0,op.insert.length]]});
 }});
 // Items integrated directly bypass Y.Text's index cache; drop it so later edits find positions.
 if(type._searchMarker)type._searchMarker.length=0;
 return true;
}
