// Calendar shell (Day · Month · Stats), the rail's "This month" card and the Month view.
// Docs: docs/CALENDAR.md. Week start and view are device preferences (calendar-prefs.ts).
import {useMemo,useState,type ReactNode} from 'react';
import type {Workspace,Node} from './data';
import {Icon} from './icons';
import type {CalendarMode} from './calendar-prefs';
import {calendarEvents,eventsOnDate} from './calendar-events.mjs';
import {taskCatalog,taskDateCounts} from './tasks.mjs';
import {workdaysV2,periodRange,updateWorkdaysV2,leaveBalances} from './workdays-v2.mjs';
import {dayInfo,splitFor,primaryTarget,statusFor,fmtDays,longDate} from './workdays-stats';
import {monthCells,weekdayLetters,trackerList,choiceStats,goalProgress,periodBounds,datesIn} from './tracker-stats.mjs';
import {allTrackers,fmtMinutes} from './trackers.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import './calendar-v3.css';

const MODES:[CalendarMode,string][]=[['day','Day'],['week','Week'],['month','Month'],['stats','Stats']];

/** View switch, Today, optional period arrows and title, and Calendar settings. */
export function CalendarBar({mode,onMode,onToday,title,onPrev,onNext,prevLabel='Previous',nextLabel='Next',weekStart,onWeekStart,workdays,onWorkdays,onTrackers,disabled}:{mode:CalendarMode;onMode:(m:CalendarMode)=>void;onToday:()=>void;title?:ReactNode;onPrev?:()=>void;onNext?:()=>void;prevLabel?:string;nextLabel?:string;weekStart:0|1;onWeekStart:(v:0|1)=>void;workdays:boolean;onWorkdays:(on:boolean)=>void;onTrackers:()=>void;disabled:boolean}){
 const [settings,setSettings]=useState(false);
 return <div className="cal3-bar">
  <div className="cal3-modes" role="tablist" aria-label="Calendar view">{MODES.map(([id,label])=><button key={id} role="tab" aria-selected={mode===id} onClick={()=>onMode(id)}>{label}</button>)}</div>
  {title&&<h1 className="cal3-title">{title}</h1>}
  <span className="cal3-spacer"/>
  {onPrev&&<button className="icon-button cal3-nav" aria-label={prevLabel} title={prevLabel} onClick={onPrev}><Icon name="back" size={16}/></button>}
  <button className="cal3-today" onClick={onToday}>Today</button>
  {onNext&&<button className="icon-button cal3-nav" aria-label={nextLabel} title={nextLabel} onClick={onNext}><Icon name="forward" size={16}/></button>}
  <div className="cal3-settings">
   <button className="icon-button" aria-label="Calendar settings" title="Calendar settings" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}><Icon name="settings" size={17}/></button>
   {settings&&<div className="cal3-settings-panel" role="group" aria-label="Calendar settings">
    <fieldset><legend>Weeks start on</legend>
     {([[1,'Monday'],[0,'Sunday']] as [0|1,string][]).map(([v,label])=><label key={v}><input type="radio" name="cal3-week-start" checked={weekStart===v} onChange={()=>onWeekStart(v)}/>{label}</label>)}
    </fieldset>
    <label className="cal3-switch"><span><strong>Workdays</strong><small>Home / office / leave, plans and office targets</small></span><input type="checkbox" role="switch" aria-label="Enable Workdays" checked={workdays} disabled={disabled} onChange={e=>onWorkdays(e.target.checked)}/></label>
    <button className="cal3-settings-link" onClick={()=>{setSettings(false);onTrackers();}}>Manage daily trackers…</button>
    <button className="cal3-settings-done" onClick={()=>setSettings(false)}>Done</button>
   </div>}
  </div>
 </div>;
}
export const setWorkdaysEnabled=(on:boolean)=>(d:Workspace)=>updateWorkdaysV2(d,(w:any)=>({...w,enabled:on}));

/** Rail summary: this month's office share, leave left and the most common answer per tracker. Opens Stats. */
export function ThisMonthCard({doc,date,today,weekStart=1,onOpenStats}:{doc:Workspace;date:string;today:string;weekStart?:0|1;onOpenStats:()=>void}){
 const w=useMemo(()=>workdaysV2(doc,date),[doc.web.workdays]),month=periodRange(date,'month');
 const split=useMemo(()=>w.enabled?splitFor(w,month.start,month.end,today):null,[w,month.start,today]);
 const rule=w.enabled?primaryTarget(w):null,status=split?statusFor(split,rule,today):null;
 const leave=useMemo(()=>{if(!w.enabled)return null;const t=leaveBalances(w,today).types.find((x:any)=>!x.archived&&x.remaining!==null);return t?{name:t.name,days:t.remaining/2}:null;},[w,today]);
 const trackers=useMemo(()=>trackerList(doc).active.map((d:any)=>choiceStats(doc,d.id,month.start,month.end,today)).filter(Boolean),[doc.web.dailyTrackers,month.start,today]);
 // Custom trackers: goal progress in the goal period in progress, or the month's choice top answer.
 const custom=useMemo(()=>allTrackers(doc).filter((t:any)=>t.source==='custom'&&t.enabled).map((t:any)=>{
  if(t.type==='choice'){const c=choiceStats(doc,t,month.start,month.end,today);return {id:t.id,label:t.label,text:c?.top?c.top.label:'',note:c?.top?` · ${c.top.count} of ${c.logged}`:''};}
  const g=t.goal?goalProgress(doc,t,today,today,weekStart):null,word=g?({day:'today',week:'this week',month:'this month'} as any)[g.per]:'';
  const f=(n:number)=>t.type==='duration'?fmtMinutes(Math.round(n)):String(+n.toFixed(1));
  return {id:t.id,label:t.label,text:g?`${g.amount===null?'–':f(g.amount)}/${f(g.target)}${g.met?' ✓':''}`:'',note:g?' '+word:''};
 }),[doc.web.trackers,month.start,today,weekStart]);
 if(!split&&!trackers.length&&!custom.length)return null;
 const name=longDate(month.start,{month:'long'});
 return <section className="cal3-summary" aria-label={`This month, ${name}`}>
  <div className="cal3-summary-head"><h2>{name}</h2><button onClick={onOpenStats}>Stats <Icon name="forward" size={13}/></button></div>
  {split&&<button className="cal2-work cal3-summary-row" onClick={onOpenStats} aria-label={`Workdays: ${split.share??0}% office${rule?`, target ${rule.value}%`:''}${status?`, ${status.text}`:''}. Open Stats`}>
   <span>Office share</span><span><b>{split.share===null?'–':split.share+'%'}</b>{rule&&<small> · target {rule.value}%</small>}</span>
  </button>}
  {split&&<div className="cal3-split" aria-hidden="true"><i style={{flex:split.office||0,background:'var(--wd-WFO)'}}/><i style={{flex:split.home||0,background:'var(--wd-WFH)'}}/><i style={{flex:split.leave||0,background:'var(--wd-Leave)'}}/></div>}
  {split&&<p className="cal3-summary-note">{fmtDays(split.office)} office · {fmtDays(split.home)} home · {fmtDays(split.leave)} leave{split.pending.length?` · ${split.pending.length} to confirm`:''}</p>}
  {leave&&<div className="cal3-summary-row"><span>{leave.name} left</span><b>{fmtDays(leave.days)} {leave.days===1?'day':'days'}</b></div>}
  {trackers.map((t:any)=><div className="cal3-summary-row" key={t.id}><span>{t.label}</span>{t.top?<span><b>{t.top.label}</b><small> · {t.top.count} of {t.logged}</small></span>:<small>not logged yet</small>}</div>)}
  {custom.map(t=><div className="cal3-summary-row" key={t.id}><span>{t.label}</span>{t.text?<span><b>{t.text}</b><small>{t.note}</small></span>:<small>not logged yet</small>}</div>)}
 </section>;
}

type DayPanelProps={doc:Workspace;date:string;today:string;workdays:boolean;onOpenDay:(date:string)=>void;onClose:()=>void};
function DayPanel({doc,date,today,workdays,onOpenDay,onClose}:DayPanelProps){
 const tasks=useMemo(()=>taskCatalog(doc,today).tasks.filter((t:any)=>t.node.taskState==='TODO'&&(t.deadline===date||t.plan.scheduledDate===date||(date===today&&t.inToday))),[doc.tables.bullets,date,today]);
 const reminders=useMemo(()=>eventsOnDate(calendarEvents(doc),date),[doc.web.calendarEvents,date]);
 const notes=useMemo(()=>{const idx=snapshotIndex(doc.tables.bullets);return ((idx.children.get('journal-'+date)||[]) as Node[]).filter(n=>n.text.trim()).slice(0,3);},[doc.tables.bullets,date]);
 const info=workdays?dayInfo(workdaysV2(doc,date),date,today):null;
 const title=longDate(date,{weekday:'long',day:'numeric',month:'long'});
 return <aside className="cal3-day-panel" aria-label={title}>
  <div className="cal3-day-panel-head"><div><small>{date===today?'Today':' '}</small><h2>{title}</h2></div><button className="icon-button" aria-label="Close day" onClick={onClose}><Icon name="close" size={16}/></button></div>
  {info&&(info.modes.some(Boolean)||info.holiday)&&<p className="cal3-day-work">{info.label}</p>}
  {reminders.length+tasks.length===0&&notes.length===0&&<p className="cal3-muted">Nothing planned.</p>}
  {(reminders.length>0||tasks.length>0)&&<ul className="cal3-day-list">
   {reminders.map((e:any)=><li key={'r'+e.id} className="is-reminder"><span>{e.time||'All day'}</span>{e.title}</li>)}
   {tasks.slice(0,12).map((t:any)=><li key={t.node.id}><span>{t.plan.scheduledDate===date&&t.plan.taskStartTime?String(t.plan.taskStartTime):'Task'}</span>{t.node.text||'Untitled task'}</li>)}
  </ul>}
  {notes.length>0&&<div className="cal3-day-notes"><strong>Notes</strong>{notes.map(n=><p key={n.id}>{n.text.slice(0,140)}</p>)}</div>}
  <button className="cal3-open-day" onClick={()=>onOpenDay(date)}>Open day</button>
 </aside>;
}

/** Seven days side by side (a list of days on phones): reminders and tasks in time order; a day opens on click. */
export function CalendarWeek({doc,date,today,weekStart,workdays,onOpenDay}:{doc:Workspace;date:string;today:string;weekStart:0|1;workdays:boolean;onOpenDay:(date:string)=>void}){
 const {start,end}=periodBounds(date,'week',weekStart),days:string[]=datesIn(start,end);
 const w=useMemo(()=>workdaysV2(doc,date),[doc.web.workdays]),events=calendarEvents(doc);
 const all=useMemo(()=>taskCatalog(doc,today).tasks.filter((t:any)=>t.node.taskState==='TODO'),[doc.tables.bullets,today]);
 return <div className="cal3-week" role="list" aria-label={`Week of ${longDate(start,{day:'numeric',month:'long'})}`}>
  {days.map(d=>{
   const info=workdays?dayInfo(w,d,today):null,[a,b]=info?.modes||[],set=!!info?.modes.some(Boolean);
   const items=[...eventsOnDate(events,d).map((e:any)=>({key:'r'+e.id,time:e.time||'',label:e.title,kind:'reminder'})),
    ...all.filter((t:any)=>t.deadline===d||t.plan.scheduledDate===d||(d===today&&t.inToday)).map((t:any)=>({key:'t'+t.node.id,time:t.plan.scheduledDate===d&&t.plan.taskStartTime?String(t.plan.taskStartTime):'',label:t.node.text||'Untitled task',kind:t.deadline===d&&t.plan.scheduledDate!==d?'due':'task'}))]
    .sort((x,y)=>(x.time?0:1)-(y.time?0:1)||x.time.localeCompare(y.time));
   const head=longDate(d,{weekday:'long',day:'numeric',month:'long'});
   return <section key={d} role="listitem" className={'cal3-week-day'+(d===today?' today':'')+(info?.holiday?' holiday':'')} aria-label={`${head}${items.length?`, ${items.length} item${items.length===1?'':'s'}`:', nothing planned'}`}>
    <button className="cal3-week-head" onClick={()=>onOpenDay(d)} aria-label={`Open ${head}`}>
     <span>{longDate(d,{weekday:'short'})}</span><b>{+d.slice(8)}</b>{set&&<i className={'cal3-band'+(info!.planned?' planned':'')} style={{['--a' as any]:`var(--wd-${a||b})`,['--b' as any]:`var(--wd-${b||a})`}} aria-hidden="true"/>}
    </button>
    {info?.holiday&&<p className="cal3-week-holiday">{info.holiday}</p>}
    {items.length?<ul>{items.slice(0,8).map(it=><li key={it.key} className={'is-'+it.kind}>{it.time&&<time>{it.time}</time>}<span>{it.label}</span></li>)}{items.length>8&&<li className="is-more">+{items.length-8} more</li>}</ul>:<p className="cal3-muted">Nothing planned</p>}
   </section>;})}
 </div>;
}

/** A roomy month: workday band, task and reminder counts and a note mark per day; a day opens beside it. */
export function CalendarMonth({doc,date,today,weekStart,workdays,onOpenDay}:{doc:Workspace;date:string;today:string;weekStart:0|1;workdays:boolean;onOpenDay:(date:string)=>void}){
 const [picked,setPicked]=useState<string|null>(date.slice(0,7)===today.slice(0,7)?today:null);
 const w=useMemo(()=>workdaysV2(doc,date),[doc.web.workdays]),events=calendarEvents(doc);
 const taskDates=useMemo(()=>taskDateCounts(doc),[doc.tables.bullets]);
 const noted=useMemo(()=>{const set=new Set<string>(),idx=snapshotIndex(doc.tables.bullets);for(const n of doc.tables.bullets as Node[])if(n.journalDate&&((idx.children.get(n.id)||[]) as Node[]).some(c=>c.text.trim()))set.add(n.journalDate);return set;},[doc.tables.bullets]);
 const cells=monthCells(date,weekStart),title=longDate(date.slice(0,7)+'-01',{month:'long',year:'numeric'});
 return <div className={'cal3-month'+(picked?' has-panel':'')}>
  <div className="cal3-month-grid-wrap">
   <div className="cal3-month-head" aria-hidden="true">{weekdayLetters(weekStart).map((l:string,i:number)=><span key={i}>{l}</span>)}</div>
   <div className="cal3-month-grid" role="grid" aria-label={title}>
    {cells.map(({date:d,inMonth}:{date:string;inMonth:boolean})=>{
     const info=workdays?dayInfo(w,d,today):null,[a,b]=info?.modes||[],set=!!info?.modes.some(Boolean);
     const rem=eventsOnDate(events,d).length,tasks=taskDates.get(d)||0,note=noted.has(d);
     const label=longDate(d,{weekday:'long',day:'numeric',month:'long'})+(tasks?`, ${tasks} task${tasks===1?'':'s'}`:'')+(rem?`, ${rem} reminder${rem===1?'':'s'}`:'')+(note?', has notes':'')+(info&&(set||info.holiday)?`, ${info.label}`:'');
     return <button key={d} role="gridcell" aria-label={label} aria-pressed={picked===d} className={['cal3-cell',inMonth?'':'out',d===today?'today':'',picked===d?'picked':'',info?.holiday?'holiday':''].filter(Boolean).join(' ')} onClick={()=>setPicked(d)} onDoubleClick={()=>onOpenDay(d)}>
      <span className="cal3-cell-top"><b>{+d.slice(8)}</b>{set&&<i className={'cal3-band'+(info!.planned?' planned':'')} style={{['--a' as any]:`var(--wd-${a||b})`,['--b' as any]:`var(--wd-${b||a})`}} aria-hidden="true"/>}</span>
      {info?.holiday&&<span className="cal3-cell-line">{info.holiday}</span>}
      <span className="cal3-cell-meta" aria-hidden="true">{tasks>0&&<span>{tasks} {tasks===1?'task':'tasks'}</span>}{rem>0&&<span className="is-reminder">{rem} {rem===1?'reminder':'reminders'}</span>}{note&&<span className="is-note">notes</span>}</span>
     </button>;})}
   </div>
  </div>
  {picked&&<DayPanel doc={doc} date={picked} today={today} workdays={workdays} onOpenDay={onOpenDay} onClose={()=>setPicked(null)}/>}
 </div>;
}
