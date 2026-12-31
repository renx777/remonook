// Habits screen (docs/HABITS.md): every tracker as a card with a dot grid of recent weeks and a one-tap check, a
// habit page with the year, streaks, a month calendar and notes on its days. Built on web.trackers (Calendar
// trackers): no second store, so Calendar, Stats and the Dashboard always show the same history.
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Workspace} from './data';
import {Icon} from './icons';
import {LibraryDialog} from './StudyFolders';
import {TrackerEditor} from './TrackerEditor';
import {tint} from './TrackerViews';
import {longDate} from './workdays-stats';
import {localDate} from './calendar-events.mjs';
import {setDailyTracker} from './daily-trackers.mjs';
import {allTrackers,trackersData,valueOn,setTrackerValue,archiveTracker,fmtValue,fmtMinutes,fmtGoal,noteOn,notesFor,setTrackerNote,habitSettings,setHabitSettings,moveDashboardHabits,NOTE_LIMIT} from './trackers.mjs';
import {addDaysIso,periodBounds,monthCells,weekdayLetters,amountOf,meets,goalProgress,streak,intensity,freeDates,counts,shiftPeriod} from './tracker-stats.mjs';
import {workdaysV2} from './workdays-v2.mjs';
import {accountLocalKey} from './data';
import {dashboard as dashboardData} from './dashboard.mjs';
import './habits.css';

type Change=(update:(d:Workspace)=>Workspace)=>void;
type Props={doc:Workspace;disabled:boolean;weekStart:0|1;onChange:Change;embedded?:boolean};
const QUICK=[5,15,30,60];
const shortDate=(d:string)=>longDate(d,{weekday:'short',day:'numeric',month:'short'});
const hue=(t:any)=>t.source==='custom'&&t.color?'trk-'+t.color:'trk-accent';
const initial=(t:any)=>t.icon||[...t.label.trim()][0]?.toUpperCase()||'•';

/** Whether a day of a habit is done: Yes, any answer, or the day's goal met (any amount without a daily goal). */
export function doneOn(doc:Workspace,t:any,date:string){
 const v=valueOn(doc,t,date);if(v===null)return false;
 if(t.type==='yesno')return v===true;if(t.type==='choice')return true;
 const a=amountOf(t,v);return t.goal?.per==='day'?meets(t.goal,a):(a??0)>0;
}
function setValue(t:any,date:string,value:unknown):(d:Workspace)=>Workspace{
 return d=>t.source==='daily'?setDailyTracker(d,date,t.id,value as string|null):setTrackerValue(d,date,t.id,value);
}
/** Columns of weeks ending with the week of `today`, each holding its seven days in display order. */
function weekColumns(today:string,weeks:number,weekStart:0|1){
 const last=periodBounds(today,'week',weekStart).start,cols:string[][]=[];
 for(let w=weeks-1;w>=0;w--){const start=addDaysIso(last,-7*w);cols.push(Array.from({length:7},(_,i)=>addDaysIso(start,i)));}
 return cols;
}
function cellLook(doc:Workspace,t:any,date:string,today:string,free:Set<string>){
 if(date>today)return {cls:' is-future',label:'Upcoming',style:undefined};
 const v=valueOn(doc,t,date);
 if(v===null)return free.has(date)?{cls:' is-free',label:'Day off',style:undefined}:{cls:counts(t,date)?'':' is-off',label:counts(t,date)?'Not logged':'Not counted',style:undefined};
 if(t.type==='choice'){const keys=Object.keys(t.options),i=keys.indexOf(v as string),k=keys.length<=1?1:1-0.65*i/(keys.length-1);return {cls:'',label:t.options[v as string],style:{background:tint(k)}};}
 const a=amountOf(t,v),ref=t.goal&&t.goal.per==='day'&&t.goal.comparison==='atLeast'?t.goal.value:0;
 const k=t.type==='yesno'?(v?1:0.14):t.goal?.comparison==='atMost'?(meets(t.goal,a)?1:0.3):intensity({...t,goal:ref?t.goal:undefined},a,ref||a||1)!;
 return {cls:'',label:fmtValue(t,v),style:{background:tint(k)}};
}

function DotGrid({doc,t,today,weekStart,weeks,free,onDay,label}:{doc:Workspace;t:any;today:string;weekStart:0|1;weeks:number;free:Set<string>;onDay?:(d:string)=>void;label:string}){
 const cols=useMemo(()=>weekColumns(today,weeks,weekStart),[today,weeks,weekStart]);
 return <div className="hb-grid" role="group" aria-label={label}>{cols.map((col,i)=>{const first=col.find(d=>d.slice(8)==='01'),month=first&&i>0?longDate(first,{month:'short'}):'';return <div className="hb-col" key={col[0]}><span className="hb-col-label" aria-hidden="true">{month}</span>{col.map(date=>{const look=cellLook(doc,t,date,today,free),title=`${shortDate(date)}: ${look.label}`;
  return onDay?<button key={date} type="button" className={'hb-dot'+look.cls+(date===today?' is-today':'')} style={look.style} title={title} aria-label={title} disabled={date>today} onClick={()=>onDay(date)}/>:<span key={date} className={'hb-dot'+look.cls+(date===today?' is-today':'')} style={look.style} title={title}/>;})}</div>;})}</div>;
}
export type Range='week'|'month'|'year';
const RANGES:[Range,string][]=[['week','Week'],['month','Month'],['year','Year']];
/** The chosen range for cards, kept on this device. */
function useRange():[Range,(r:Range)=>void]{
 const key=accountLocalKey('habits-range'),[range,setRange]=useState<Range>(()=>{try{const v=localStorage.getItem(key);return v==='week'||v==='month'?v:'year';}catch{return 'year';}});
 return [range,r=>{setRange(r);try{localStorage.setItem(key,r);}catch{/* the choice lasts for this visit */}}];
}
function RangeSwitch({range,onRange}:{range:Range;onRange:(r:Range)=>void}){
 return <div className="hb-range" role="group" aria-label="Show">{RANGES.map(([id,name])=><button type="button" key={id} aria-pressed={range===id} onClick={()=>onRange(id)}>{name}</button>)}</div>;
}
/** One button per day, in the habit's hue: the week as large circles, the month as a calendar of small squares. */
function DayButtons({doc,t,today,dates,inRange,free,variant,onDay,label}:{doc:Workspace;t:any;today:string;dates:string[];inRange?:(d:string)=>boolean;free:Set<string>;variant:'week'|'month';onDay:(d:string)=>void;label:string}){
 return <div className={'hb-days hb-days-'+variant} role="group" aria-label={label}>{dates.map(date=>{const look=cellLook(doc,t,date,today,free),done=doneOn(doc,t,date),out=inRange&&!inRange(date),title=`${shortDate(date)}: ${look.label}`;
  return <button type="button" key={date} className={'hb-daybtn'+look.cls+(done?' is-done':'')+(out?' is-out':'')+(date===today?' is-today':'')} style={look.style} disabled={date>today} aria-label={title} title={title} onClick={()=>onDay(date)}>
   {variant==='week'&&<small>{longDate(date,{weekday:'narrow'})}</small>}<span>{+date.slice(8)}</span></button>;})}</div>;
}
function RangeView({range,...p}:{range:Range;doc:Workspace;t:any;today:string;weekStart:0|1;free:Set<string>;onDay:(d:string)=>void;anchor?:string}){
 const anchor=p.anchor||p.today;
 if(range==='week'){const {start}=periodBounds(anchor,'week',p.weekStart);return <DayButtons {...p} variant="week" dates={Array.from({length:7},(_,i)=>addDaysIso(start,i))} label={`${p.t.label}, this week`}/>;}
 if(range==='month'){const cells=monthCells(anchor,p.weekStart);return <><div className="hb-days-head" aria-hidden="true">{weekdayLetters(p.weekStart).map((l:string,i:number)=><span key={i}>{l}</span>)}</div><DayButtons {...p} variant="month" dates={cells.map((c:any)=>c.date)} inRange={d=>d.slice(0,7)===anchor.slice(0,7)} label={`${p.t.label}, ${longDate(anchor.slice(0,7)+'-01',{month:'long'})}`}/></>;}
 return <DotGrid {...p} weeks={30} label={`${p.t.label}, last 30 weeks`}/>;
}
/** Done days so far in this week, month and year, against the days that count. */
function periodStats(doc:Workspace,t:any,today:string,weekStart:0|1){
 // Count from when the habit started: its creation, or an earlier day logged in the past.
 let born=typeof t.createdAt==='string'?t.createdAt.slice(0,10):'';
 for(const [date,values] of Object.entries(trackersData(doc).entries as Record<string,Record<string,unknown>>))if(values?.[t.id]!=null&&(!born||date<born))born=date;
 return (['week','month','year'] as const).map(per=>{const b=periodBounds(today,per,weekStart).start,start=born>b&&born<=today?born:b;let done=0,due=0;for(let d=start;d<=today;d=addDaysIso(d,1)){if(counts(t,d))due++;if(doneOn(doc,t,d))done++;}return {per,done,due};});
}

/** Logs one day of any habit: Yes/No, an answer, an amount or a time. */
function DayEditor({t,doc,date,disabled,onChange}:{t:any;doc:Workspace;date:string;disabled:boolean;onChange:Change}){
 const value=valueOn(doc,t,date),set=(v:unknown)=>onChange(setValue(t,date,v));
 const [num,setNum]=useState(''),[hours,setHours]=useState(''),[mins,setMins]=useState('');
 useEffect(()=>{setNum(value===null?'':String(value));setHours(value===null?'':String(Math.floor(Number(value)/60)));setMins(value===null?'':String(Number(value)%60));},[t.id,date,value]);
 const minutes=(Number(hours)||0)*60+(Number(mins)||0),step=t.step||1;
 return <div className="hb-day-editor" role="group" aria-label={`${t.label} on ${shortDate(date)}`}>
  {t.type==='yesno'&&<div className="hb-choice"><button type="button" aria-pressed={value===true} disabled={disabled} onClick={()=>set(true)}>Done</button><button type="button" aria-pressed={value===false} disabled={disabled} onClick={()=>set(false)}>Not done</button></div>}
  {t.type==='choice'&&<div className="hb-choice">{Object.entries(t.options).map(([id,name])=><button type="button" key={id} aria-pressed={value===id} disabled={disabled} onClick={()=>set(id)}>{name as string}</button>)}</div>}
  {t.type==='number'&&<form className="hb-amount" onSubmit={e=>{e.preventDefault();if(num!=='')set(Math.max(0,Number(num)));}}>
   <button type="button" aria-label={'Less '+t.label} disabled={disabled} onClick={()=>setNum(String(Math.max(0,+((Number(num)||0)-step).toFixed(2))))}>−</button>
   <input aria-label={t.label+(t.unit?' in '+t.unit:'')} type="number" min="0" step="any" inputMode="decimal" value={num} onChange={e=>setNum(e.target.value)}/>
   <button type="button" aria-label={'More '+t.label} disabled={disabled} onClick={()=>setNum(String(+((Number(num)||0)+step).toFixed(2)))}>+</button>
   {t.unit&&<span className="hb-muted">{t.unit}</span>}<button className="hb-primary" disabled={disabled||num===''}>Save</button></form>}
  {t.type==='duration'&&<form className="hb-amount" onSubmit={e=>{e.preventDefault();set(Math.min(1440,Math.round(minutes)));}}>
   <input aria-label={t.label+' hours'} type="number" min="0" max="24" placeholder="0" value={hours} onChange={e=>setHours(e.target.value)}/><span className="hb-muted">h</span>
   <input aria-label={t.label+' minutes'} type="number" min="0" max="59" placeholder="0" value={mins} onChange={e=>setMins(e.target.value)}/><span className="hb-muted">m</span>
   {QUICK.map(q=><button type="button" key={q} aria-label={'Add '+fmtMinutes(q)} disabled={disabled} onClick={()=>{const n=minutes+q;setHours(String(Math.floor(n/60)));setMins(String(n%60));}}>+{fmtMinutes(q)}</button>)}
   <button className="hb-primary" disabled={disabled||(hours===''&&mins==='')}>Save</button></form>}
  {value!==null&&<button type="button" className="hb-text" disabled={disabled} onClick={()=>set(null)}>Clear</button>}
 </div>;
}

/** The card's check: tap to tick a Yes/No habit, tap to add one step to a count (the ring fills toward the goal),
 * and a small editor for times and answers. */
function QuickCheck({doc,t,today,disabled,onChange}:{doc:Workspace;t:any;today:string;disabled:boolean;onChange:Change}){
 const [open,setOpen]=useState(false),ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const close=(e:MouseEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('mousedown',close);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',esc);};},[open]);
 const value=valueOn(doc,t,today),done=doneOn(doc,t,today);
 if(t.type==='yesno')return <button type="button" className={'hb-check'+(done?' is-done':'')} aria-pressed={done} aria-label={`${t.label} today: ${done?'done':'not done'}`} disabled={disabled} onClick={()=>onChange(setValue(t,today,done?null:true))}><Icon name="check" size={20}/></button>;
 if(t.type==='number'){
  const amount=Number(value)||0,goal=t.goal?.per==='day'&&t.goal.comparison==='atLeast'?t.goal.value:0,ratio=goal?Math.min(1,amount/goal):amount>0?1:0,r=17,c=2*Math.PI*r;
  return <button type="button" className={'hb-ring'+(done?' is-done':'')} aria-label={`Add ${t.step||1}${t.unit?' '+t.unit:''} to ${t.label}. Today: ${amount}${goal?' of '+goal:''}`} disabled={disabled} onClick={()=>onChange(setValue(t,today,+(amount+(t.step||1)).toFixed(2)))}>
   <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r={r} className="hb-ring-track"/><circle cx="20" cy="20" r={r} className="hb-ring-fill" strokeDasharray={c} strokeDashoffset={c*(1-ratio)}/></svg>
   {done?<Icon name="check" size={16}/>:<Icon name="plus" size={16}/>}<small>{amount}{goal?'/'+goal:''}</small></button>;
 }
 return <div className="hb-quick" ref={ref}><button type="button" className={'hb-check'+(done?' is-done':'')} aria-expanded={open} aria-label={`${t.label} today: ${value===null?'not logged':fmtValue(t,value)}. Change`} disabled={disabled} onClick={()=>setOpen(!open)}>{done?<Icon name="check" size={20}/>:value===null?<Icon name="plus" size={18}/>:<small>{fmtValue(t,value)}</small>}</button>
  {open&&<div className="hb-popover"><DayEditor t={t} doc={doc} date={today} disabled={disabled} onChange={u=>{onChange(u);if(t.type==='choice')setOpen(false);}}/></div>}</div>;
}

function HabitCard({doc,t,today,weekStart,disabled,free,range,onChange,onOpen}:{doc:Workspace;t:any;today:string;weekStart:0|1;disabled:boolean;free:Set<string>;range:Range;onChange:Change;onOpen:(day?:string)=>void}){
 const s=streak(doc,t,today,weekStart,free),done=doneOn(doc,t,today);
 // A Yes/No day toggles in place; other kinds open the habit page on that day.
 const onDay=(d:string)=>{if(d>today)return;if(t.type==='yesno')onChange(setValue(t,d,doneOn(doc,t,d)?null:true));else onOpen(d);};
 return <article className={'hb-card '+hue(t)+(done?' is-done':'')} aria-label={t.label}>
  <header><button type="button" className="hb-card-open" onClick={()=>onOpen()} aria-label={`Open ${t.label}`}><span className="hb-icon" aria-hidden="true">{initial(t)}</span><span className="hb-card-title"><strong>{t.label}</strong><small>{t.why||fmtGoal(t)||'Open for notes and history'}</small></span></button>
   {s.current>0&&<span className="hb-streak" title={`${s.current} ${s.per==='day'?'day':s.per} streak`} aria-label={`${s.current} ${s.per==='day'?'day':s.per} streak`}><Icon name="sprout" size={13}/>{s.current}</span>}
   <QuickCheck doc={doc} t={t} today={today} disabled={disabled} onChange={onChange}/></header>
  {range==='year'?<button type="button" className="hb-grid-open" tabIndex={-1} aria-hidden="true" onClick={()=>onOpen()}><DotGrid doc={doc} t={t} today={today} weekStart={weekStart} weeks={30} free={free} label={`${t.label}, last 30 weeks`}/></button>
   :<RangeView range={range} doc={doc} t={t} today={today} weekStart={weekStart} free={free} onDay={onDay}/>}
 </article>;
}

function HabitPage({doc,t,today,weekStart,disabled,free,initialDay,onChange,onBack,onEdit}:{doc:Workspace;t:any;today:string;weekStart:0|1;disabled:boolean;free:Set<string>;initialDay?:string;onChange:Change;onBack:()=>void;onEdit?:()=>void}){
 const start=initialDay&&initialDay<=today?initialDay:today;
 const [day,setDay]=useState(start),[month,setMonth]=useState(start),[note,setNote]=useState(noteOn(doc,t.id,start)),[error,setError]=useState(''),[view,setView]=useState<Range>('year');
 const stats=periodStats(doc,t,today,weekStart);
 useEffect(()=>setNote(noteOn(doc,t.id,day)),[day,t.id]);// not on every save, so typing is never reset
 const stored=noteOn(doc,t.id,day);
 const s=streak(doc,t,today,weekStart,free),notes=notesFor(doc,t.id),cells=monthCells(month,weekStart),g=t.goal?goalProgress(doc,t,today,today,weekStart):null;
 const saveNote=()=>{if(note.trim()===noteOn(doc,t.id,day))return;try{onChange(d=>setTrackerNote(d,day,t.id,note));setError('');}catch(e){setError((e as Error).message);}};
 const pick=(d:string)=>{if(d>today)return;saveNote();setDay(d);};
 const schedule=t.days&&t.days.length<7?t.days.map((n:number)=>new Date(Date.UTC(2026,10,1+n)).toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'})).join(', '):'Every day';
 return <section className={'hb-page '+hue(t)} aria-label={t.label}>
  <div className="hb-page-bar"><button type="button" className="hb-icon-button" onClick={()=>{saveNote();onBack();}} aria-label="Back to habits"><Icon name="back" size={18}/></button>{onEdit&&<button type="button" className="hb-icon-button" disabled={disabled} onClick={onEdit} aria-label={`Edit ${t.label}`}><Icon name="edit" size={16}/></button>}</div>
  <header className="hb-page-head"><span className="hb-icon hb-icon-large" aria-hidden="true">{initial(t)}</span><div><h2>{t.label}</h2>{t.why&&<p>{t.why}</p>}</div></header>
  <div className="hb-panel hb-overview"><div className="hb-overview-head"><strong>{view==='week'?'This week':view==='month'?longDate(today.slice(0,7)+'-01',{month:'long',year:'numeric'}):'Last 12 months'}</strong><RangeSwitch range={view} onRange={setView}/></div>
   {view==='year'?<DotGrid doc={doc} t={t} today={today} weekStart={weekStart} weeks={53} free={free} onDay={pick} label={`${t.label}, the last year`}/>:<RangeView range={view} doc={doc} t={t} today={today} weekStart={weekStart} free={free} onDay={pick}/>}</div>
  <dl className="hb-stats">{stats.map(x=><div key={x.per}><dt>{x.per==='week'?'This week':x.per==='month'?'This month':'This year'}</dt><dd><strong>{x.done}</strong><span>/ {x.due} {x.due===1?'day':'days'}</span></dd><i aria-hidden="true"><b style={{width:(x.due?Math.round(100*x.done/x.due):0)+'%'}}/></i></div>)}</dl>
  <ul className="hb-chips" aria-label="Summary">
   <li><Icon name="sprout" size={14}/>Streak {s.current} {s.per==='day'?(s.current===1?'day':'days'):s.per==='week'?(s.current===1?'week':'weeks'):(s.current===1?'month':'months')}</li>
   <li>Best {s.best}</li><li>{fmtGoal(t)||schedule}</li>
   {g&&<li>{g.per==='day'?'Today':g.per==='week'?'This week':'This month'}: {t.type==='duration'?fmtMinutes(g.amount??0):t.type==='yesno'?`${g.amount??0}×`:g.amount??0} of {t.type==='duration'?fmtMinutes(g.target):g.target}</li>}
  </ul>
  <div className="hb-panel hb-month">
   <div className="hb-month-head"><strong>{longDate(month.slice(0,7)+'-01',{month:'long',year:'numeric'})}</strong><span><button type="button" className="hb-icon-button" aria-label="Previous month" onClick={()=>setMonth(shiftPeriod(month,'month',-1))}><Icon name="back" size={14}/></button><button type="button" className="hb-icon-button" aria-label="Next month" disabled={month.slice(0,7)>=today.slice(0,7)} onClick={()=>setMonth(shiftPeriod(month,'month',1))}><Icon name="forward" size={14}/></button></span></div>
   <div className="hb-month-grid">{weekdayLetters(weekStart).map((l:string,i:number)=><span key={'h'+i} className="hb-month-label" aria-hidden="true">{l}</span>)}
    {cells.map((c:any)=>{const done=doneOn(doc,t,c.date),logged=valueOn(doc,t,c.date)!==null,hasNote=!!noteOn(doc,t.id,c.date);return <button type="button" key={c.date} className={'hb-month-day'+(c.inMonth?'':' is-out')+(done?' is-done':logged?' is-logged':'')+(free.has(c.date)&&!logged?' is-free':'')+(c.date===day?' is-selected':'')+(c.date===today?' is-today':'')} disabled={c.date>today} aria-pressed={c.date===day} aria-label={`${shortDate(c.date)}: ${logged?fmtValue(t,valueOn(doc,t,c.date)):free.has(c.date)?'day off':'not logged'}${hasNote?', has a note':''}`} onClick={()=>pick(c.date)}>{+c.date.slice(8)}{hasNote&&<i aria-hidden="true"/>}</button>;})}
   </div>
  </div>
  <div className="hb-panel hb-day">
   <h3>{day===today?'Today':shortDate(day)}{free.has(day)&&<small> · Day off in Workdays</small>}</h3>
   <DayEditor t={t} doc={doc} date={day} disabled={disabled} onChange={onChange}/>
   <label className="hb-note"><span>Note</span><textarea maxLength={NOTE_LIMIT} rows={2} disabled={disabled} placeholder="What went well? What got in the way?" value={note} onChange={e=>setNote(e.target.value)} onBlur={saveNote}/></label>
   {note.trim()!==stored&&<div className="hb-note-actions"><button type="button" className="hb-primary" disabled={disabled} onClick={saveNote}>Save note</button></div>}
   {error&&<p role="alert">{error}</p>}
  </div>
  <div className="hb-panel hb-notes"><h3>Notes</h3>{notes.length?<ol>{notes.map(n=><li key={n.date}><button type="button" onClick={()=>{saveNote();setDay(n.date);setMonth(n.date);}}><small>{shortDate(n.date)}</small><span>{n.text}</span></button></li>)}</ol>:<p className="hb-muted">No notes yet. Choose a day and write what went well or what got in the way.</p>}</div>
 </section>;
}

function HabitSettings({doc,disabled,onChange,onClose}:{doc:Workspace;disabled:boolean;onChange:Change;onClose:()=>void}){
 const s=habitSettings(doc),dash=dashboardData(doc).habits,waiting=dash?Object.values(dash).filter((h:any)=>!h.archived).length:0,workdaysOn=workdaysV2(doc).enabled;
 const [notice,setNotice]=useState(''),[error,setError]=useState('');
 const move=(auto?:boolean)=>{try{let moved=0;onChange(d=>{const out=moveDashboardHabits(auto?setHabitSettings(d,{dashboardHabits:'auto'}):d);moved=out.moved;return out.doc;});setNotice(moved?`Moved ${moved} Dashboard ${moved===1?'habit':'habits'} with their history.`:'');setError('');}catch(e){setError((e as Error).message);}};
 return <LibraryDialog title="Habit settings" onClose={onClose}><form className="hb-settings" onSubmit={e=>{e.preventDefault();onClose();}}>
  <fieldset><legend>Look</legend><div className="hb-looks">
   {([['glass','Quiet glass','Calm cards, colour only on done days, and a frosted bar that floats over the list.'],['tonal','Soft tonal','Each habit gets a soft wash of its colour, with round day pills.']] as const).map(([id,name,help])=><label key={id} className={'hb-look-pick hb-pick-'+id}><input type="radio" name="hb-look" checked={s.look===id} disabled={disabled} onChange={()=>onChange(d=>setHabitSettings(d,{look:id}))}/><span className="hb-look-swatch" aria-hidden="true"><i/><i/><i/></span><span>{name}<small>{help}</small></span></label>)}
  </div></fieldset>
  <label className="hb-switch"><span>Leave and holidays keep streaks<small>{workdaysOn?'Public holidays and full days of leave in Workdays don’t break a daily streak.':'Turn on Workdays in Calendar to mark leave and holidays.'}</small></span><input type="checkbox" role="switch" checked={s.freeDays} disabled={disabled} onChange={e=>onChange(d=>setHabitSettings(d,{freeDays:e.target.checked}))}/></label>
  <fieldset><legend>Habits added on the Dashboard</legend>
   <label><input type="radio" name="hb-dash" checked={s.dashboardHabits==='ask'} disabled={disabled} onChange={()=>onChange(d=>setHabitSettings(d,{dashboardHabits:'ask'}))}/><span>Ask me each time<small>Choose a full habit (grid, notes, streaks) or a simple Dashboard check when you add one.</small></span></label>
   <label><input type="radio" name="hb-dash" checked={s.dashboardHabits==='auto'} disabled={disabled} onChange={()=>move(true)}/><span>Move them here automatically<small>New Dashboard habits become habits here, and existing ones move now with their history.</small></span></label>
  </fieldset>
  {waiting>0&&s.dashboardHabits==='ask'&&<button type="button" className="hb-text" disabled={disabled} onClick={()=>move()}>Move {waiting} Dashboard {waiting===1?'habit':'habits'} here now</button>}
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  <footer><button className="hb-primary">Done</button></footer>
 </form></LibraryDialog>;
}

export function HabitsView({doc,disabled,weekStart,onChange,embedded=false}:Props){
 const [range,setRange]=useRange(),[openDay,setOpenDay]=useState<string|undefined>();
 const [openId,setOpenId]=useState<string|null>(null),[editor,setEditor]=useState<string|null>(null),[settings,setSettings]=useState(false),[error,setError]=useState('');
 const [today,setToday]=useState(localDate());
 useEffect(()=>{const id=setInterval(()=>setToday(localDate()),60000);return()=>clearInterval(id);},[]);
 const change:Change=update=>{if(disabled)return;try{onChange(update);setError('');}catch(e){setError((e as Error).message);}};
 const trackers=useMemo(()=>allTrackers(doc).filter((t:any)=>t.enabled),[doc]);
 const archived=Object.values(trackersData(doc).definitions).filter((d:any)=>d.archived) as any[];
 const freeOn=habitSettings(doc).freeDays,free=useMemo(()=>freeOn?freeDates(doc,addDaysIso(today,-800),addDaysIso(today,60),today):new Set<string>(),[doc,today,freeOn]);
 const look=habitSettings(doc).look,open=trackers.find((t:any)=>t.id===openId),done=trackers.filter((t:any)=>doneOn(doc,t,today)&&counts(t,today)).length,due=trackers.filter((t:any)=>counts(t,today)).length;
 return <section className={'habits hb-look-'+look+(embedded?' is-embedded':'')} aria-label="Habits">
  {open?<HabitPage key={open.id+(openDay||'')} initialDay={openDay} doc={doc} t={open} today={today} weekStart={weekStart} disabled={disabled} free={free} onChange={change} onBack={()=>setOpenId(null)} onEdit={open.source==='custom'?()=>setEditor(open.id):undefined}/>:<>
   <div className="hb-bar"><header className="hb-head"><div>{!embedded&&<h1 className="rn-display">Habits</h1>}<p className="hb-muted" aria-live="polite">{trackers.length?`${done} of ${due} done today`:'Small things, every day.'}</p>{due>0&&<span className="hb-progress" aria-hidden="true"><b style={{width:Math.round(100*done/due)+'%'}}/></span>}</div>
    <div className="hb-head-actions"><button type="button" className="hb-icon-button" aria-label="Habit settings" onClick={()=>setSettings(true)}><Icon name="settings" size={16}/></button><button type="button" className="hb-primary" disabled={disabled} onClick={()=>setEditor('new')}><Icon name="plus" size={15}/>New habit</button></div></header>
   {trackers.length>0&&<RangeSwitch range={range} onRange={setRange}/>}</div>
   {error&&<p role="alert" className="hb-error">{error}</p>}
   {trackers.length?<div className={'hb-list hb-list-'+range}>{trackers.map((t:any)=><HabitCard key={t.id} doc={doc} t={t} today={today} weekStart={weekStart} disabled={disabled} free={free} range={range} onChange={change} onOpen={d=>{setOpenDay(d);setOpenId(t.id);}}/>)}</div>
    :<div className="hb-empty"><span aria-hidden="true"><Icon name="sprout" size={30}/></span><h2>Start with one small habit</h2><p>Each day you show up fills a square. Habits use the same trackers as Calendar.</p><button type="button" className="hb-primary" disabled={disabled} onClick={()=>setEditor('new')}><Icon name="plus" size={15}/>New habit</button></div>}
   {archived.length>0&&<details className="hb-archived"><summary>Archived habits ({archived.length})</summary>{archived.map(d=><div key={d.id}><span>{d.label}</span><button type="button" className="hb-text" disabled={disabled} onClick={()=>change(x=>archiveTracker(x,d.id,false))}>Restore</button></div>)}</details>}
  </>}
  {editor&&<TrackerEditor doc={doc} id={editor==='new'?null:editor} disabled={disabled} weekStart={weekStart} onChange={change} onClose={()=>setEditor(null)}/>}
  {settings&&<HabitSettings doc={doc} disabled={disabled} onChange={change} onClose={()=>setSettings(false)}/>}
 </section>;
}
