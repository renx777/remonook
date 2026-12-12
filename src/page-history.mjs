// Keep text changes only. A page undo must never restore a workspace snapshot.
export function createPageHistory(){
  const undo=[], redo=[];
  let group=null;
  const last=(stack,page)=>stack.findLast(entry=>entry.page===page);
  function clear(page){
    for(const stack of [undo,redo]){
      for(let i=stack.length-1;i>=0;i--)if(!page||stack[i].page===page)stack.splice(i,1);
    }
    group=null;
  }
  function record(page,id,before,after,now=Date.now()){
    if(before===after)return;
    const prior=last(undo,page);
    if(group && group===prior && group.id===id && group.after===before && now-group.time<700){
      group.after=after;
      group.time=now;
    }else{
      group={page,id,before,after,time:now};
      undo.push(group);
      if(undo.length>30)undo.shift();
    }
    for(let i=redo.length-1;i>=0;i--)if(redo[i].page===page)redo.splice(i,1);
  }
  function step(page,forward,read,apply){
    const from=forward?redo:undo;
    const entry=last(from,page);
    if(!entry)return;
    // A later sync, restore or outside edit wins over stale local history.
    const node=read(entry.id);
    const valid=node && (node.id===page?node.pageRole==='page':node.pageRole==='body'&&node.parentId===page);
    if(!valid||node.text!==(forward?entry.before:entry.after)){
      clear(page);
      return false;
    }
    apply(entry.id,forward?entry.after:entry.before);
    from.splice(from.indexOf(entry),1);
    (forward?undo:redo).push(entry);
    group=null;
    return true;
  }
  return {record,step,clear,can:(page,forward=false)=>!!last(forward?redo:undo,page)};
}
