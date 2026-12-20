import {Icon} from './icons';
import {useMemo,useRef,useState,useLayoutEffect} from 'react';
import type {Workspace} from './data';
import {updateTask} from './tasks.mjs';
import {timelineItems,timelineLayout,clockMinutes,clockTime,snapMinute,changeTimelineItem,addTimelineItem} from './calendar-timeline.mjs';
type Item={id:string;source:string;type:string;title:string;time:string;minutes:number};
export function CalendarTimeline({doc,date,disabled,onChange}:{doc:Workspace;date:string;disabled:boolean;onChange:(update:(doc:Workspace)=>Workspace)=>void}){
 const items=useMemo(()=>timelineLayout(timelineItems(doc,date)),[doc.tables.bullets,doc.web.calendarEvents,date]);
 const [error,setError]=useState(''),[editing,setEditing]=useState<Item|null>(null),[time,setTime]=useState('09:00'),[minutes,setMinutes]=useState('30'),[preview,setPreview]=useState<{id:string;value:number;resize:boolean}|null>(null);
 const [draft,setDraft]=useState<{type:'task'|'event';title:string;time:string;minutes:string}|null>(null);
 const draftTitle = useRef<HTMLInputElement>(null);
 const adding = draft !== null;
 useLayoutEffect(()=>{if(adding)draftTitle.current?.focus();},[adding]);
 const addAt = (minute:number) => {
  setEditing(null);
  setError('');
  setDraft(previous=>previous ? {...previous,time:clockTime(minute)} : {type:'task',title:'',time:clockTime(minute),minutes:'30'});
  if(adding)draftTitle.current?.focus();
 };
 const scroll=useRef<HTMLDivElement>(null),positioned=useRef('');
 useLayoutEffect(()=>{if(!scroll.current||positioned.current===date)return;scroll.current.scrollTop=items.length?Math.max(0,Math.min(...items.map((i:any)=>i.start))-60):8*60;positioned.current=date;},[date,items.length]);
 const gesture=useRef<{item:Item;y:number;base:number;resize:boolean;value:number}|null>(null);
 const change=(item:Item,patch:{time?:string;minutes?:number})=>{try{onChange(d=>changeTimelineItem(d,item,patch));setError('');return true;}catch(e){setError(e instanceof Error?e.message:String(e));return false;}};
 const open=(item:Item)=>{setDraft(null);setEditing(item);setTime(item.time);setMinutes(String(item.minutes||30));setError('');};
 const pointer=(item:Item,resize:boolean)=>({
  onPointerDown:(e:React.PointerEvent<HTMLButtonElement>)=>{if(disabled||e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const base=resize?item.minutes||30:clockMinutes(item.time);gesture.current={item,y:e.clientY,base,resize,value:base};setPreview({id:item.id,value:base,resize});},
  onPointerMove:(e:React.PointerEvent<HTMLButtonElement>)=>{const g=gesture.current;if(!g)return;const v=g.resize?Math.max(5,Math.min(1440,Math.round((g.base+e.clientY-g.y)/5)*5)):snapMinute(g.base+e.clientY-g.y);g.value=v;setPreview({id:item.id,value:v,resize:g.resize});},
  onPointerUp:(e:React.PointerEvent<HTMLButtonElement>)=>{const g=gesture.current;gesture.current=null;setPreview(null);if(!g)return;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(g.value!==g.base)change(g.item,g.resize?{minutes:g.value}:{time:clockTime(g.value)});},
  onPointerCancel:()=>{gesture.current=null;setPreview(null);},onLostPointerCapture:()=>{gesture.current=null;setPreview(null);},
  onKeyDown:(e:React.KeyboardEvent<HTMLButtonElement>)=>{if(!['ArrowUp','ArrowDown'].includes(e.key)||disabled)return;e.preventDefault();const delta=(e.key==='ArrowUp'?-1:1)*(e.shiftKey?15:5);change(item,resize?{minutes:Math.max(5,Math.min(1440,(item.minutes||30)+delta))}:{time:clockTime(snapMinute(clockMinutes(item.time)+delta))});}
 });
 return <div className="calendar-timeline">{error&&<p role="alert">{error}</p>}
 {draft&&<form className="timeline-editor timeline-add" aria-label="Schedule on timeline" onSubmit={e=>{
  e.preventDefault();
  if(disabled)return;
  try {
   onChange(d=>addTimelineItem(d,{...draft,date,minutes:Number(draft.minutes)}));
   setDraft(null);
   setError('');
  } catch(error) {setError(error instanceof Error?error.message:String(error));}
 }}>
  <strong>Schedule for {draft.time}</strong>
  <label>Type<select value={draft.type} onChange={e=>setDraft({...draft,type:e.target.value==='event'?'event':'task'})}><option value="task">Task</option><option value="event">Event or reminder</option></select></label>
  <label className="timeline-add-title">Title<input ref={draftTitle} required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
  <label>Start time<input type="time" required value={draft.time} onChange={e=>setDraft({...draft,time:e.target.value})}/></label>
  {draft.type==='task'&&<label>Minutes<input type="number" min="5" max="1440" required value={draft.minutes} onChange={e=>setDraft({...draft,minutes:e.target.value})}/></label>}
  <button type="submit" disabled={disabled||!draft.title.trim()}>Add {draft.type}</button>
  <button type="button" onClick={()=>{setDraft(null);setError('');}}>Cancel</button>
 </form>}
 {editing&&<form className="timeline-editor" aria-label="Edit timeline item" onSubmit={e=>{e.preventDefault();if(!disabled&&change(editing,{time,...(editing.type==='task'?{minutes:Number(minutes)}:{})}))setEditing(null);}}><strong>{editing.title}</strong><label>Start time<input aria-label="Timeline start time" type="time" required value={time} onChange={e=>setTime(e.target.value)}/></label>{editing.type==='task'&&<label>Block minutes<input aria-label="Timeline block minutes" type="number" min="0" max="1440" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}<button disabled={disabled}>Save time</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button></form>}
 <div ref={scroll} className="timeline-scroll" tabIndex={0} aria-label="Day timeline"><div className="timeline-axis" style={{minWidth:Math.max(240,...items.map((i:any)=>i.lanes*168+48))}}>
 {Array.from({length:24},(_,hour)=><div key={hour} className="timeline-hour" style={{top:hour*60}}><span>{String(hour).padStart(2,'0')}:00</span></div>)}
 <div className="timeline-events">
 {!disabled&&Array.from({length:24},(_,hour)=><button type="button" key={hour} className="timeline-slot" style={{top:hour*60}}
  aria-label={'Schedule at '+clockTime(hour*60)} onClick={e=>{
   const bounds=e.currentTarget.getBoundingClientRect();
   const quarter=e.detail===0?0:Math.max(0,Math.min(3,Math.floor((e.clientY-bounds.top)*4/(bounds.height||60))));
   addAt(hour*60+quarter*15);
  }}><span aria-hidden="true">+</span></button>)}
 {draft?.time&&<div className="timeline-slot-selected" aria-hidden="true" style={{top:clockMinutes(draft.time)}}/>}
 {items.map((item:any)=>{const p=preview?.id===item.id?preview:null,start=p&&!p.resize?p.value:item.start,duration=p?.resize?p.value:item.minutes;return <article className={'timeline-block '+item.type+(item.done?' is-complete':'')} key={item.id} style={{top:start,height:Math.max(48,Math.min(1440-start,duration||48)),left:`${item.lane*100/item.lanes}%`,width:`${100/item.lanes}%`}}>
 {item.type==='task'&&<input type="checkbox" className="timeline-check" aria-label={`Complete calendar task ${item.title.slice(0,80)}`} checked={false} disabled={disabled} onChange={()=>{try{onChange(d=>updateTask(d,item.source,{taskState:'DONE'}));setError('');}catch(e){setError(e instanceof Error?e.message:String(e));}}}/>}<button className="timeline-move" aria-label={'Move '+item.title} title="Drag or use arrow keys to move" disabled={disabled} {...pointer(item,false)}><Icon name="grip" size={16}/></button><button className="timeline-title" onClick={()=>open(item)} aria-label={'Edit time for '+item.title}><span>{item.type==='event'&&<svg className="timeline-bell" aria-label="Reminder" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>}{item.title}</span><small>{clockTime(start)}{item.type==='task'&&duration?' · '+duration+' min':''}{start+duration>1440?' · continues tomorrow':''}</small></button>
 {item.type==='task'&&<button className="timeline-resize" aria-label={'Resize '+item.title} title="Drag or use arrow keys to resize" disabled={disabled} {...pointer(item,true)}><Icon name="resizeVertical" size={16}/></button>}</article>;})}</div>
 </div></div>{!disabled&&<p className="timeline-help">Select an empty time slot to schedule a task or event.</p>}
 </div>;
}
