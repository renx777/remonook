// Workspace snapshots are immutable. Content edits keep IDs, slots, parents and
// mirror identities; structural mutations produce a new array and build anew.
const indexes=new WeakMap(),edits=new WeakMap();
export function contentIndex(nodes){
 let value=indexes.get(nodes);
 if(!value){
  const slots=new Map(),mirrors=new Map();
  for(let i=0;i<nodes.length;i++){
   const node=nodes[i];slots.set(node.id,i);
   if(node.mirrorSourceId){let group=mirrors.get(node.mirrorSourceId);if(!group)mirrors.set(node.mirrorSourceId,group=[]);group.push(i);}
  }
  value={slots,mirrors};indexes.set(nodes,value);
 }
 return value;
}
export function rememberContentEdit(before,after,changed){
 indexes.set(after,contentIndex(before));
 let next=edits.get(before);if(!next)edits.set(before,next=new WeakMap());
 next.set(after,changed);
}
// Nested weak keys avoid retaining earlier full snapshots through a typing chain.
export function contentEditChanges(before,after){return edits.get(before)?.get(after);}
