import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import type {Workspace} from './data';
import {accountLocalKey} from './data';
import {Icon} from './icons';
import {dashboardDay,captureItem} from './dashboard-day.mjs';
import {eventOnDate,occurrenceComplete,calendarEvents,upcomingEvents,completeCalendarEvent,localDate} from './calendar-events.mjs';
import {updateTask} from './tasks.mjs';
import {parseQuickTask,relativeDay,addDays} from './natural-date.mjs';
import {inboxDestinations,INBOX_ID} from './inbox.mjs';
import {CalendarTrackers} from './CalendarTrackers';
import {TrackerEditor} from './TrackerEditor';
import {periodRange,workdaysV2,updateWorkdaysV2} from './workdays-v2.mjs';
import {splitFor,primaryTarget,targetText,fmtDays} from './workdays-stats';
const Voice=lazy(()=>import('./VoiceCapture').then(m=>({default:m.VoiceCapture})));
type Core={doc:Workspace;disabled:boolean;today:string;onChange:(update:(doc:Workspace)=>Workspace)=>void;onCalendar:(date:string)=>void};
type Day=ReturnType<typeof dashboardDay>;
type Row=Day['timed'][number];

export function DailyPlan({doc,today,disabled,onCalendar,onChange,day,now,onTask,onNote}:Core&{day:Day;now:number;onTask:(id:string)=>void;onNote:(id:string)=>void}){
 const [section,setSection]=useState('today'),[expanded,setExpanded]=useState(false);
 const [problem,setProblem]=useState('');
 const [schedule,setSchedule]=useState(''),[hour,setHour]=useState('09:00');
 const tomorrow=addDays(today,1);
 const preview=useMemo(()=>section==='today'?[
  ...day.rows.filter(t=>t.scheduled===tomorrow||t.deadline===tomorrow).map(t=>t.title),
  ...calendarEvents(doc).filter(e=>eventOnDate(e,tomorrow)&&!occurrenceComplete(e,tomorrow)).map(e=>e.title)
 ]:[],[day,doc.web.calendarEvents,tomorrow,section]);
 const events=useMemo(()=>upcomingEvents(calendarEvents(doc),today),[doc.web.calendarEvents,today]);
 const clock=new Date(now).toTimeString().slice(0,5);
 const count=section==='tasks'?day.rows.length:events.length;
 const row=(r:Row)=>{
  const task=r.type==='task',late=r.day&&r.day<today;
  const when=section==='tasks'?r.day&&relativeDay(r.day,today):r.time||(!task?'All day':'');
  return <div key={r.type+r.id}><div className="dash-agenda-row">
   <button className="dash-task-check" disabled={disabled} aria-label={'Complete dashboard '+r.type+' '+r.title}
    onClick={()=>task?onTask(r.id):onChange(d=>completeCalendarEvent(d,r.id,today))}><Icon name="check" size={12}/></button>
   <button className="dash-agenda-link" onClick={()=>task?onNote(r.id):onCalendar(today)}>
    <strong>{r.title}</strong>
    <small className={late?'is-overdue':''}>{[when,late?'Overdue':'',!task?'Calendar':'',r.deadline===today?'Due today':''].filter(Boolean).join(' · ')}</small>
   </button>
   {task&&section==='tasks'&&<button className="dash-time" aria-label={'Schedule '+r.title} title="Schedule today" disabled={disabled} onClick={()=>{setSchedule(schedule===r.id?'':r.id);setHour(r.time||'09:00')}}><Icon name="clock" size={15}/></button>}
  </div>
  {section==='tasks'&&schedule===r.id&&<form className="dash-when" onSubmit={e=>{
    e.preventDefault();
    try{onChange(d=>updateTask(d,r.id,{scheduledDate:today,taskStartTime:hour,taskBlockMinutes:r.minutes||30,taskPlanning:'ACTIVE'}));
    setProblem('');setSchedule('');setSection('today');}catch(e){setProblem((e as Error).message)}
  }}><input type="time" required aria-label="Task start time" value={hour} onChange={e=>setHour(e.target.value)}/><button disabled={disabled}>Schedule today</button></form>}
  </div>;
 };
 const past=day.timed.filter(r=>r.time<clock),next=day.timed.slice(past.length);
 return <div className="dash-agenda">
  <div className="dash-agenda-tabs">{[['today','Plan'],['tasks','Tasks'],['reminders','Reminders']].map(([id,title])=>
   <button key={id} aria-pressed={section===id} className={section===id?'is-active':''} onClick={()=>{setSection(id);setExpanded(false);setProblem('');setSchedule('')}}>{title}{id!=='today'&&<span>{id==='tasks'?day.rows.length:events.length}</span>}</button>)}</div>
  {problem&&<small role="alert">{problem}</small>}
  <div className="dash-agenda-items" key={section}>
   {section==='today'?<>
    {!!day.overdue.length&&<details><summary>Overdue · {day.overdue.length}</summary>{day.overdue.map(row)}</details>}
    {past.map(row)}
    {!!day.timed.length&&<div className="dash-now">Now · {clock}</div>}
    {next.map(row)}
    {!!day.anytime.length&&<><small>Anytime</small>{day.anytime.map(row)}</>}
    {!day.timed.length&&!day.anytime.length&&<p>Nothing scheduled today.</p>}
    {!!preview.length&&<details><summary>Tomorrow · {preview.length}</summary>{preview.slice(0,3).map((label,i)=><p key={i}>{label}</p>)}<button className="dash-widget-footer-link" onClick={()=>onCalendar(tomorrow)}>Open tomorrow →</button></details>}
   </>:section==='tasks'?day.rows.slice(0,expanded?undefined:3).map(row):
    events.slice(0,expanded?undefined:3).map(e=><button key={e.key} className="dash-reminder-row" onClick={()=>onCalendar(e.occurrenceDate)}><span>{relativeDay(e.occurrenceDate,today)}</span><span><strong>{e.title}</strong><small>{e.time}</small></span></button>)}
   {section!=='today'&&!count&&<p>No {section} to show.</p>}
  </div>
  {section!=='today'&&count>3&&<button className="dash-expand" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show less':'Show more'}</button>}
  <button className="dash-widget-footer-link" onClick={()=>onCalendar(today)}>Open calendar <Icon name="forward" size={13}/></button>
 </div>;
}

export function Capture({doc,disabled,onChange,onCalendar,onNote,id,user,onAttach}:Omit<Core,'today'>&{id:string;user:Pick<User,'getIdToken'>|null;onNote:(id:string)=>void;onAttach:(id:string,files:File[])=>void}){
 const key=accountLocalKey('dashboard-draft-'+id);
 const [text,setText]=useState(()=>{try{return window.localStorage.getItem(key)||''}catch{return ''}});
 const [kind,setKind]=useState('note'),[date,setDate]=useState(''),[time,setTime]=useState(''),[voice,setVoice]=useState(false);
 const [target,setTarget]=useState(''),[query,setQuery]=useState(''),[choosing,setChoosing]=useState(false);
 const [last,setLast]=useState({id:'',label:'',date:''}),[error,setError]=useState(''),[files,setFiles]=useState<File[]>([]);
 const draft=useRef(text);draft.current=text;
 useEffect(()=>{
  const save=()=>{try{if(draft.current)window.localStorage.setItem(key,draft.current);else window.localStorage.removeItem(key)}catch{}};
  const timer=setTimeout(save,200);return()=>clearTimeout(timer);
 },[key,text]);
 useEffect(()=>()=>{try{if(draft.current)window.localStorage.setItem(key,draft.current);else window.localStorage.removeItem(key)}catch{}},[key]);
 const reminder=kind==='reminder',today=localDate(),parsed=kind==='task'?parseQuickTask(text,today):null;
 const matches=useMemo(()=>choosing?inboxDestinations(doc,query).filter((n:{id:string})=>n.id!==INBOX_ID).slice(0,12):[],[choosing,query,doc]);
 const destination=!target?'Inbox':target===':root:'?'Notes':doc.tables.bullets.find(n=>n.id===target)?.text||'Choose destination';
 return <form className="dash-capture" onSubmit={e=>{
  e.preventDefault();if(disabled||!text.trim())return;
  try{
   if(files.some(file=>file.size>2*1024*1024))throw Error('Choose media up to 2 MB per file.');
   const newId=crypto.randomUUID();
   onChange(d=>captureItem(d,{kind,text,date:date||today,time,target},today,newId).doc);
   if(!reminder&&files.length)onAttach(newId,files);
   try{window.localStorage.removeItem(key)}catch{}
   setLast({id:newId,date:reminder?date||today:'',label:reminder?'In Calendar':'Open '+kind});
   draft.current='';setText('');setFiles([]);setError('');setChoosing(false);
  }catch(e){setError((e as Error).message)}
 }}>
  <div className="dash-capture-modes">{['note','task','reminder'].map(k=><button key={k} type="button" disabled={k==='reminder'&&!!files.length} aria-pressed={kind===k} onClick={()=>{setKind(k);setLast({id:'',label:'',date:''});setChoosing(false);setError('')}}>{k}</button>)}
   <button type="button" disabled={disabled} onClick={()=>setVoice(true)} aria-label="Speak or paste" title="Speak or paste">Speak</button>
  </div>
  <textarea aria-label="Quick capture note" data-capture-id={id} disabled={disabled} value={text} maxLength={6000}
   placeholder={reminder?'Reminder title':kind==='task'?'Read tomorrow at 8pm #books':'Write a note…'}
   onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}
   onChange={e=>{setText(e.target.value);setError('');setLast({id:'',label:'',date:''})}}/>
  {parsed&&<small>{[parsed.scheduledDate,parsed.taskStartTime,parsed.dueDate&&'Due '+parsed.dueDate].filter(Boolean).join(' · ')}</small>}
  {reminder&&<div className="dash-when"><input type="date" required aria-label="Reminder date" value={date||today} onChange={e=>setDate(e.target.value)}/><input type="time" aria-label="Reminder time" value={time} onChange={e=>setTime(e.target.value)}/></div>}
  {choosing&&<div className="dash-dest"><input autoFocus placeholder="Find a note" aria-label="Find a destination" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
   {[{id:'',title:'Inbox',path:''},{id:':root:',title:'Notes',path:''},...matches].map(n=><button type="button" key={n.id} onClick={()=>{setTarget(n.id);setChoosing(false);setQuery('')}}>{n.path&&n.path+' / '}{n.title}</button>)}</div>}
  {error&&<small role="alert">{error}</small>}
  <div className="dash-capture-footer">
   {last.label&&!last.id?<span role="status">{last.label}</span>:last.label?<button type="button" onClick={()=>last.date?onCalendar(last.date):onNote(last.id)}>{last.label} ↗</button>:reminder?<span>Calendar</span>:<button type="button" aria-label="Capture destination" aria-expanded={choosing} onClick={()=>setChoosing(!choosing)}>{destination} ▾</button>}
   {!reminder&&(files.length?<button type="button" onClick={()=>{setFiles([]);setError('')}}>{files.length} files ×</button>:<label className="dash-attach">Attach<input aria-label="Attach media" type="file" multiple accept="image/*,audio/*,video/mp4,video/webm,video/ogg" onChange={e=>{setFiles(Array.from(e.target.files||[]));e.target.value=''}}/></label>)}
   <button className="dash-capture-submit" disabled={disabled||!text.trim()} aria-label={kind==='note'?'Add capture to notes':'Add '+kind}><Icon name="forward" size={16}/></button>
  </div>
  {voice&&<Suspense fallback="Loading…"><Voice user={user} disabled={disabled} onChange={onChange} onClose={()=>setVoice(false)} onDone={message=>setLast({id:'',label:message,date:''})}/></Suspense>}
 </form>;
}

export function SharedTrackers({doc,disabled,today,onChange,weekStart}:Omit<Core,'onCalendar'>&{weekStart:0|1}){
 const [edit,setEdit]=useState<string|null>(null),[settings,setSettings]=useState(false);
 const open=(id:string)=>{setSettings(false);setEdit(id)};
 return <>
  <CalendarTrackers showHabits={false} workModeInHeader doc={doc} date={today} disabled={disabled} onChange={onChange} weekStart={weekStart}
    settingsOpen={settings} onSettings={setSettings} onNewTracker={()=>open('')} onEditTracker={open}/>
  {edit!==null&&<TrackerEditor doc={doc} disabled={disabled} id={edit||null} weekStart={weekStart} onChange={onChange} onClose={()=>setEdit(null)}/>}
 </>;
}

export function WorkdaysSnapshot({doc,disabled,today,onChange,onCalendar}:Core){
 const [open,setOpen]=useState(false);
 const w=workdaysV2(doc,today),{start,end}=periodRange(today);
 const split=splitFor(w,start,end,today),goal=primaryTarget(w);
 return <div className="dash-workdays">
  {!w.enabled?<><p>Track office, home and leave days in Calendar.</p>
    <button className="dash-primary" disabled={disabled} onClick={()=>onChange(d=>updateWorkdaysV2(d,v=>({...v,enabled:true})))}>Enable Workdays</button></>:<>
   <div>{new Date(today+'T12:00:00').toLocaleDateString(undefined,{month:'long'})} · {split.share===null?'No office share yet':split.share+'% office'}</div>
   <div className="dash-work-counts">{(['office','home','leave'] as const).map(k=><span key={k}><b>{fmtDays(split[k])}</b>{k}</span>)}</div>
   {!!split.planned&&<small>Includes {fmtDays(split.planned)} planned days</small>}
   {goal&&<small>{targetText(goal)}</small>}
   {!!split.pending.length&&<small>{split.pending.length} to confirm</small>}
   <button className="dash-widget-footer-link" onClick={()=>setOpen(true)}>Open heatmap →</button>
   {open&&<CalendarTrackers hideRow doc={doc} date={today} disabled={disabled} onChange={onChange} workspaceOpen onWorkspace={setOpen} onDate={onCalendar}/>}
  </>}
 </div>;
}
