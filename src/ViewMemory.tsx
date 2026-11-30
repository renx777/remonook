import {createContext,useContext,useLayoutEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
// Transient, account-local UI state. Never enters notes, backups or sync.
export function createViewMemory(){
 const values=new Map<string,any>();
 return {get:(key:string)=>values.get(key),set:(key:string,value:any)=>{values.delete(key);values.set(key,value);while(values.size>32)values.delete(values.keys().next().value!);}};
}
export const ViewMemoryContext=createContext<ReturnType<typeof createViewMemory>|null>(null);
export function useViewMemoryStore(owner:string){
 const ref=useRef<{owner:string;memory:ReturnType<typeof createViewMemory>}|null>(null);
 if(!ref.current||ref.current.owner!==owner)ref.current={owner,memory:createViewMemory()};
 return ref.current.memory;
}
export function useRememberedState<T>(key:string,initial:T):[T,Dispatch<SetStateAction<T>>]{
 const memory=useContext(ViewMemoryContext);
 const [state,setState]=useState(()=>({key,memory,value:(memory?.get(key)??initial) as T}));
 if(state.key!==key)setState({key,memory,value:(memory?.get(key)??initial) as T});
 const value=state.key===key&&state.memory===memory?state.value:(memory?.get(key)??initial) as T;
 useLayoutEffect(()=>{memory?.set(key,value);},[memory,key,value]);
 return [value,update=>setState(previous=>({key,memory,value:typeof update==='function'?(update as (value:T)=>T)(previous.key===key&&previous.memory===memory?previous.value:value):update}))];
}
/** Restore a page after its lazy content has established a scroll range. */
export function useRememberedScroll(key:string){
 const memory=useContext(ViewMemoryContext),ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return;
  const target=Number(memory?.get(key)||0);let frame=0,tries=0;
  const cancel=()=>cancelAnimationFrame(frame);
  const restore=()=>{el.scrollTop=target;if(el.scrollTop+1<target&&tries++<30)frame=requestAnimationFrame(restore);};
  if(target)restore();
  const save=()=>memory?.set(key,el.scrollTop);
  el.addEventListener('scroll',save);el.addEventListener('wheel',cancel,{passive:true});el.addEventListener('pointerdown',cancel);el.addEventListener('keydown',cancel);
  return()=>{cancel();save();el.removeEventListener('scroll',save);el.removeEventListener('wheel',cancel);el.removeEventListener('pointerdown',cancel);el.removeEventListener('keydown',cancel);};
 },[memory,key]);
 return ref;
}
