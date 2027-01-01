import {useMemo,useState} from 'react';
import type {Workspace,Node} from './data';
import {EmojiText} from './AnimatedEmoji';
import {Icon} from './icons';
import {snapshotIndex} from './outline-snapshot.mjs';
import {noteTrait} from './traits-block.mjs';
import {bulletTagStyle} from './tags.mjs';
import {pinPresentation,pinnedNotes,pinTitle,togglePinCheck} from './pinboard.mjs';
import {isMaskedPin} from './pin-mask.mjs';
import {cleanTitle,memories,pendingReview} from './dashboard-knowledge.mjs';
import {clearVisits,visits} from './dashboard-history';
import {booksIn} from './reading.mjs';

export type Destination='note'|'search'|'pinboard'|'canvas'|'mindmap'|'book'|'bookmark'|'resume'|'cards'|'mcqs'|'study';
export type OpenDestination=(kind:Destination,id:string)=>void;
type Props={doc:Workspace;kind:string;today:string;disabled:boolean;canvas:boolean;open:OpenDestination;change:(update:(doc:Workspace)=>Workspace)=>void};
type Link={kind:Destination;id:string;label:string;title:string};

function Links({items,open,empty,disabled}:Pick<Props,'open'|'disabled'>&{items:Link[];empty:string}){
 const [all,setAll]=useState(false);
 if(!items.length)return <p className="dk-empty">{empty}</p>;
 return <div className="dk-links">
  {items.slice(0,all?items.length:5).map(item=><button key={item.kind+':'+item.id} disabled={disabled&&item.kind==='resume'} onClick={()=>open(item.kind,item.id)}>
    <span><small>{item.label}</small><strong><EmojiText text={item.title}/></strong></span>
    <Icon name="forward" size={15}/>
  </button>)}
  {items.length>5&&<button className="dash-widget-footer-link" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show less':'Show all '+items.length}</button>}
 </div>;
}

function Continue({doc,open,canvas,disabled}:Props){
 const [history,setHistory]=useState(visits);
 const items=useMemo(()=>{
  const idx=snapshotIndex(doc.tables.bullets),links:Link[]=[];
  for(const {kind,id} of history){
   if(kind==='book'){
    const b=booksIn(doc).find((b:any)=>b.hash===id);
    if(b)links.push({kind,id,label:b.format.toUpperCase(),title:b.title||b.name});
   }else if(kind==='bookmark'){
    const b=doc.web.bookmarks?.[id];
    if(b&&!b.deleted)links.push({kind,id,label:'Bookmark',title:b.title||b.url});
   }else if(kind==='canvas'){
    const b=doc.web.canvases?.[id];
    if(canvas&&b&&!b.removed)links.push({kind,id,label:'Canvas',title:cleanTitle(idx.byId.get(b.rootId)?.text||b.title)});
   }else if(kind==='study'){
    if(pendingReview(doc))links.push({kind:'resume',id,label:'Study Desk',title:'Resume review'});
   }else{
    const n=idx.byId.get(id);
    if(!n||n.pageRole==='body'||(kind==='mindmap'&&!n.mindmap))continue;
    const label=kind==='mindmap'?'Mindmap':n.pageRole==='page'?'Page':noteTrait(doc,id,'YouTube',idx)?'Video lesson':'Note';
    links.push({kind,id,label,title:cleanTitle(n.text)});
   }
  }
  return links;
 },[doc,history,canvas]);
 return <><Links items={items} open={open} disabled={disabled} empty="Open a note, book or lesson and return here to pick up where you left off."/>
  {!!items.length&&<button className="dash-widget-footer-link" title="Clear recent destinations on this device" onClick={()=>{clearVisits();setHistory([])}}>Clear recent history</button>}</>;
}

function Pins({doc,open,disabled,change}:Props){
 const [all,setAll]=useState(false);
 const pins=useMemo(()=>pinnedNotes(doc).filter((n:Node)=>!pinPresentation(doc,n.id).archived),[doc]);
 const idx=snapshotIndex(doc.tables.bullets);
 return <>
  {!pins.length&&<p className="dk-empty">Pin a bullet to show it here.</p>}
  {pins.slice(0,all?pins.length:4).map((n:Node)=>{
   if(isMaskedPin(doc,n.id))return <div className="dk-pin" key={n.id} data-bullet-color={pinPresentation(doc,n.id).color||undefined}><button className="dk-title" onClick={()=>open('pinboard','')}>🔒 Masked note</button></div>;
   const children=idx.children.get(n.id)||[];
   return <div className="dk-pin" key={n.id} data-bullet-color={pinPresentation(doc,n.id).color||undefined}>
    <button className="dk-title" onClick={()=>open('note',n.id)}><EmojiText text={pinTitle(n).text.trim()||'Untitled note'}/></button>
    {children.slice(0,4).map((child:Node)=>{
     const box=bulletTagStyle(child.text)?.checkbox;
     const text=cleanTitle(child.text);
     return child.taskState!=='NONE'||box?<label key={child.id}>
      <input type="checkbox" disabled={disabled} checked={child.taskState==='DONE'||child.taskState==='NONE'&&!!box?.done} onChange={()=>change(d=>togglePinCheck(d,child.id))}/>
      <span><EmojiText text={text}/></span></label>:<button className="dk-child" key={child.id} onClick={()=>open('note',child.id)}><EmojiText text={text}/></button>;
    })}
    {children.length>4&&<button className="dk-child" onClick={()=>open('note',n.id)}>+ {children.length-4} more</button>}
   </div>;
  })}
  {pins.length>4&&<button className="dash-widget-footer-link" onClick={()=>setAll(!all)}>{all?'Show fewer pins':'Show all pins'}</button>}
  <button className="dash-widget-footer-link" onClick={()=>open('pinboard','')}>Open Pinboard →</button>
 </>;
}

function Discover({doc,open,today,kind}:Props){
 const anniversary=kind==='anniversary';
 const pool=useMemo(()=>memories(doc,today,anniversary),[doc,today,anniversary]);
 const [offset,setOffset]=useState(0);
 const base=anniversary?0:Math.floor(Date.parse(today)/86400000);
 const item=pool[(base+offset)%pool.length];
 if(!item)return <p className="dk-empty">{anniversary?'No notes from this date in earlier years.':'Older notes and book highlights will appear here.'}</p>;
 return <div className="dk-discover">
  <small>{item.source}{item.date&&' · '+new Date(item.date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small>
  <button className="dk-excerpt" onClick={()=>open('note',item.id)}><EmojiText text={item.text.slice(0,600)}/></button>
  <div><button className="dash-widget-footer-link" onClick={()=>open('note',item.id)}>Open note →</button>
  {pool.length>1&&<button className="dash-widget-footer-link" onClick={()=>setOffset(offset+1)}>Another <Icon name="refresh" size={14}/></button>}</div>
 </div>;
}

export function KnowledgeWidget(props:Props){
 if(props.kind==='continue')return <Continue {...props}/>;
 if(props.kind==='pins')return <Pins {...props}/>;
 if(props.kind==='shortcuts'){
  const {doc,open,disabled}=props,idx=snapshotIndex(doc.tables.bullets),items:Link[]=[];
  for(const id of doc.web.starredNodes||[]){
   const node=idx.byId.get(id);
   if(node)items.push({kind:'note',id,label:node.pageRole==='page'?'Page':'Starred',title:cleanTitle(node.text)});
  }
  for(const query of doc.web.starredSearches||[])items.push({kind:'search',id:query,label:'Saved search',title:query});
  return <Links items={items} open={open} disabled={disabled} empty="Star a note, page or search to add a shortcut."/>;
 }
 return <Discover {...props}/>;
}
