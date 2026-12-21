import {accountLocalKey} from './data';
import {useEffect,useRef,useState,type PointerEvent} from 'react';import type {Node} from './data';
import {loadTabs,activeTab,updateActive,openTab,closeTab,closeOthers,closeToRight,duplicateTab,reopenTab,togglePin,moveTab,stepTab,selectIndex,selectTab,findTab,freshPane,tabsForStorage} from './workspace-tabs.mjs';
export type PaneView={id:string;scope:string|null;search:string;global:boolean;width:number;back:(string|null)[];forward:(string|null)[];collapsed:Record<string,boolean>;completed?:boolean};
export type WorkspaceTab={id:string;panes:PaneView[];activePane:string;pinned?:boolean};
type TabsState={tabs:WorkspaceTab[];active:string;closed:WorkspaceTab[][]};
const read=(key:string)=>{try{return JSON.parse(localStorage.getItem(accountLocalKey(key))||'null');}catch{return null;}};
const tabId=()=>crypto.randomUUID();
/** Notes panes, kept per tab (docs/TABS.md). Everything about panes acts on the active tab. */
export function useWorkspacePanes(){
 const [state,setState]=useState<TabsState>(()=>loadTabs(read('remo-tabs-v1'),read('remo-panes-v1'),tabId) as TabsState);
 const tab=activeTab(state) as WorkspaceTab,panes=tab.panes,active=panes.find(p=>p.id===tab.activePane)||panes[0];
 const latest=useRef(state);latest.current=state;
 useEffect(()=>{try{localStorage.setItem(accountLocalKey('remo-tabs-v1'),JSON.stringify(tabsForStorage(state)));
  // Builds from before tabs still read this key; give them the tab in front.
  localStorage.setItem(accountLocalKey('remo-panes-v1'),JSON.stringify(panes));}catch{}},[state]);
 const setPanes=(change:(ps:PaneView[])=>PaneView[])=>setState(s=>updateActive(s,(t:WorkspaceTab)=>{const next=change(t.panes);return next===t.panes?t:{...t,panes:next};}) as TabsState);
 const setActivePane=(id:string|((current:string)=>string))=>setState(s=>updateActive(s,(t:WorkspaceTab)=>{const next=typeof id==='function'?id(t.activePane):id;return next===t.activePane?t:{...t,activePane:next};}) as TabsState);
 const update=(id:string,patch:Partial<PaneView>)=>setPanes(ps=>ps.map(p=>p.id===id?{...p,...patch}:p));
 const navigate=(id:string,scope:string|null)=>setPanes(ps=>ps.map(p=>p.id!==id||p.scope===scope?p:{...p,scope,search:'',back:[...p.back,p.scope].slice(-100),forward:[]}));
 const history=(id:string,forward=false)=>setPanes(ps=>ps.map(p=>{const from=forward?p.forward:p.back;if(p.id!==id||!from.length)return p;return {...p,scope:from.at(-1)!,search:'',back:forward?[...p.back,p.scope]:p.back.slice(0,-1),forward:forward?p.forward.slice(0,-1):[...p.forward,p.scope]};}));
 const add=(scope:string|null,nodes:Node[])=>{const id=crypto.randomUUID(),container=document.querySelector('.notes-panes')?.clientWidth||1000,width=panes.length===1?Math.max(320,Math.round((container-1)/2)):Math.max(320,Math.min(560,Math.round(container/(panes.length+1)))),collapsed=Object.fromEntries(nodes.map(n=>[n.id,active.collapsed[n.id]??n.collapsed]));setState(s=>updateActive(s,(t:WorkspaceTab)=>({...t,activePane:id,panes:t.panes.length===1?[{...t.panes[0],width},{...freshPane(id),scope,width,collapsed}]:[...t.panes,{...freshPane(id),scope,width,collapsed}]})) as TabsState);requestAnimationFrame(()=>document.querySelector(`[data-pane-id="${id}"]`)?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'smooth'}));};
 const close=(id:string)=>setState(s=>updateActive(s,(t:WorkspaceTab)=>{if(t.panes.length===1)return t;const at=t.panes.findIndex(p=>p.id===id),next=t.panes.filter(p=>p.id!==id);return {...t,panes:next,activePane:t.activePane===id?next[Math.max(0,at-1)].id:t.activePane};}) as TabsState);
 const switchPane=(delta:number)=>{if(panes.length<2)return;setActivePane(current=>{const at=panes.findIndex(p=>p.id===current);return panes[(at+delta+panes.length)%panes.length].id;});};
 const resize=(id:string,nextId:string,delta:number)=>setPanes(ps=>{const a=ps.find(p=>p.id===id)!,b=ps.find(p=>p.id===nextId)!,change=Math.max(320-a.width,Math.min(b.width-320,delta));return ps.map(p=>p.id===id?{...p,width:p.width+change}:p.id===nextId?{...p,width:p.width-change}:p);});
 const apply=(change:(s:TabsState)=>TabsState)=>setState(s=>change(s));
 const tabs={
  list:state.tabs,active:state.active,canReopen:state.closed.length>0,
  open:(scope:string|null,background=false)=>apply(s=>openTab(s,scope,{id:tabId(),background}) as TabsState),
  select:(id:string)=>apply(s=>selectTab(s,id) as TabsState),
  close:(id:string)=>apply(s=>closeTab(s,id,tabId) as TabsState),
  discard:(id:string)=>apply(s=>closeTab(s,id,tabId,false) as TabsState),
  closeOthers:()=>apply(s=>closeOthers(s) as TabsState),
  closeToRight:(id:string)=>apply(s=>closeToRight(s,id) as TabsState),
  duplicate:(id:string)=>apply(s=>duplicateTab(s,id,tabId()) as TabsState),
  reopen:()=>apply(s=>reopenTab(s) as TabsState),
  togglePin:(id:string)=>apply(s=>togglePin(s,id) as TabsState),
  move:(id:string,index:number)=>apply(s=>moveTab(s,id,index) as TabsState),
  step:(delta:number)=>apply(s=>stepTab(s,delta) as TabsState),
  pick:(n:number)=>apply(s=>selectIndex(s,n) as TabsState),
  /** The open tab already showing this scope, if any (read from the latest state). */
  find:(scope:string|null)=>findTab(latest.current,scope) as WorkspaceTab|undefined,
 };
 return {panes,active,activePane:active.id,setActivePane,update,navigate,history,add,close,switchPane,resize,scope:active.scope,search:active.search,setScope:(scope:string|null)=>navigate(active.id,scope),setSearch:(search:string)=>update(active.id,{search}),tab,tabs};
}
export function PaneDivider({onResize}:{onResize:(delta:number)=>void}){const start=(e:PointerEvent<HTMLDivElement>)=>{e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragX=String(e.clientX);};return <div role="separator" aria-label="Resize panes" aria-orientation="vertical" tabIndex={0} className="pane-divider" onPointerDown={start} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const from=Number(e.currentTarget.dataset.dragX);onResize(e.clientX-from);e.currentTarget.dataset.dragX=String(e.clientX);}} onPointerUp={e=>e.currentTarget.releasePointerCapture(e.pointerId)} onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();onResize(e.key==='ArrowRight'?20:-20);}}}/>;}
