// Calendar Stats: one card per tracker for a week, month, quarter or year. Workdays is the first card
// (share and target, split, leave left, plans to confirm); each daily tracker shows how often each answer
// was logged, with unlogged days as gaps. Everything is computed on this device. Docs: docs/CALENDAR.md.
import {useMemo,useState} from 'react';
import type {Workspace} from './data';
import {Icon} from './icons';
import {workdaysV2,leaveBalances} from './workdays-v2.mjs';
import {dayInfo,splitFor,primaryTarget,statusFor,fmtDays,longDate} from './workdays-stats';
import * as Dialog from '@radix-ui/react-dialog';
import {PERIODS,periodBounds,shiftPeriod,periodLabel,datesIn,trackerList,choiceStats,goalProgress} from './tracker-stats.mjs';
import {allTrackers,valueOn,viewsFor,setTrackerView,archiveTracker,fmtGoal,TYPE_NAMES} from './trackers.mjs';
import {TrackerView,TrackerTotals,TrackerCompare,VIEW_NAMES,type TrackerViewProps} from './TrackerViews';
import {accountLocalKey} from './data';
import './calendar-v3.css';

type Period=TrackerViewProps['period'];
const PERIOD_NAMES:Record<Period,string>={week:'Week',month:'Month',quarter:'Quarter',year:'Year'};
const readPeriod=():Period=>{try{const v=localStorage.getItem(accountLocalKey('calendar-stats-period'));return (PERIODS as string[]).includes(v||'')?v as Period:'month';}catch{return 'month';}};

/** Days grouped as rows: one row per month for quarter/year, one row otherwise. */
function rowsFor(start:string,end:string,period:Period){
 const days=datesIn(start,end);if(period==='week'||period==='month')return [{name:'',days}];
 const rows:{name:string;days:string[]}[]=[];for(const d of days){const key=d.slice(0,7);if(rows.at(-1)?.name!==key)rows.push({name:key,days:[]});rows.at(-1)!.days.push(d);}
 return rows.map(r=>({name:longDate(r.name+'-01',{month:'short'}),days:r.days}));
}

function WorkdaysCard({doc,start,end,period,today,onManage,onOpenDay}:{doc:Workspace;start:string;end:string;period:Period;today:string;onManage:()=>void;onOpenDay:(d:string)=>void}){
 const w=useMemo(()=>workdaysV2(doc,today),[doc.web.workdays]);
 const split=useMemo(()=>splitFor(w,start,end,today),[w,start,end,today]),rule=primaryTarget(w),status=statusFor(split,rule,today);
 const leave=useMemo(()=>leaveBalances(w,today).types.filter((t:any)=>!t.archived&&t.remaining!==null),[w,today]);
 const rows=useMemo(()=>rowsFor(start,end,period).map(r=>({...r,days:r.days.map(d=>dayInfo(w,d,today))})),[w,start,end,period,today]);
 return <section className="cal3-card cal3-card-wide" aria-label="Workdays">
  <div className="cal3-card-head"><h2>Workdays</h2><button className="cal3-card-action" onClick={onManage}>Plan, leave and holidays</button></div>
  <div className="cal3-work">
   <div className="cal3-work-head">
    <p className="cal3-big">{split.share===null?'–':split.share+'%'}</p>
    <p className="cal3-muted">office{rule?` · target ${rule.value}%`:''}</p>
    {status&&<p className={'cal3-status is-'+status.tone}>{status.text}</p>}
    <p className="cal3-work-counts">{fmtDays(split.office)} office · {fmtDays(split.home)} home · {fmtDays(split.leave)} leave{split.planned>0?' · incl. plans':''}</p>
    {leave.map((t:any)=><p className="cal3-work-counts" key={t.id}>{t.name}: <b>{fmtDays(t.remaining/2)}</b> left</p>)}
    {(split.pending.length>0||split.missing.length>0)&&<p className="cal3-attention">{split.pending.length>0&&`${split.pending.length} plan${split.pending.length===1?'':'s'} to confirm`}{split.pending.length>0&&split.missing.length>0&&' · '}{split.missing.length>0&&`${split.missing.length} day${split.missing.length===1?'':'s'} not recorded`}</p>}
   </div>
   <div className="cal3-heat" role="group" aria-label="Every day in this period">
    {rows.map(r=><div className="cal3-heat-row" key={r.name||'all'}>{r.name&&<span className="cal3-heat-name">{r.name}</span>}<div className="cal3-heat-days">{r.days.map(i=>{const [a,b]=i.modes,set=i.modes.some(Boolean);return <button key={i.date} className={'cal3-heat-day'+(i.off?' off':'')+(set&&i.planned?' planned':'')+(i.date===today?' today':'')} title={`${longDate(i.date,{day:'numeric',month:'short'})}: ${i.label}`} aria-label={`${longDate(i.date,{weekday:'short',day:'numeric',month:'short'})}: ${i.label}`} style={set?{['--a' as any]:`var(--wd-${a||b})`,['--b' as any]:`var(--wd-${b||a})`}:undefined} data-set={set||undefined} onClick={()=>onOpenDay(i.date)}/>;})}</div></div>)}
   </div>
  </div>
  <div className="cal3-legend" aria-hidden="true"><span><i style={{background:'var(--wd-WFO)'}}/>Office</span><span><i style={{background:'var(--wd-WFH)'}}/>Home</span><span><i style={{background:'var(--wd-Leave)'}}/>Leave</span><span><i className="planned"/>Planned</span></div>
 </section>;
}

/** One tracker in its chosen view; the title opens the tracker panel. */
function TrackerCard({onPick,onView,...p}:TrackerViewProps&{onPick:()=>void;onView:(view:string)=>void}){
 const t=p.t,views=viewsFor(t);
 return <section className={'cal3-card '+(t.color?'trk-'+t.color:'trk-accent')} aria-label={t.label}>
  <div className="cal3-card-head"><h2><button className="trk-title" onClick={onPick} aria-label={`Open ${t.label}`}>{t.label}</button></h2>{!t.enabled&&<span className="cal3-muted">{t.source==='custom'?'archived':'turned off'}</span>}{t.goal&&<span className="cal3-muted trk-goal">{fmtGoal(t)}</span>}
   <select className="trk-view-select" aria-label={`View for ${t.label}`} value={p.view} onChange={e=>onView(e.target.value)}>{views.map((v:string)=><option key={v} value={v}>{VIEW_NAMES[v as keyof typeof VIEW_NAMES]}</option>)}</select></div>
  <TrackerView {...p}/>
  <TrackerTotals {...p}/>
 </section>;
}

/** Every view that suits a tracker, with totals, Edit and Archive. */
function TrackerPanel({p,trackers,onClose,onEdit,onArchive}:{p:TrackerViewProps;trackers:any[];onClose:()=>void;onEdit?:()=>void;onArchive?:()=>void}){
 const t=p.t;
 return <Dialog.Root open onOpenChange={o=>{if(!o)onClose();}}><Dialog.Portal container={document.querySelector('.app')||document.body}><Dialog.Overlay className="tracker-overlay"/>
  <Dialog.Content className={'tracker-dialog trk-panel '+(t.color?'trk-'+t.color:'trk-accent')} aria-describedby={undefined}>
   <header><Dialog.Title>{t.label}</Dialog.Title><Dialog.Close aria-label={`Close ${t.label}`}><Icon name="close" size={20}/></Dialog.Close></header>
   <p className="cal3-muted">{TYPE_NAMES[t.type as keyof typeof TYPE_NAMES]}{t.goal?' · '+fmtGoal(t):''} · {periodLabel(p.anchor,p.period,p.weekStart)}</p>
   <TrackerTotals {...p}/>
   {viewsFor(t).map((v:string)=><section key={v} className="trk-panel-view" aria-label={VIEW_NAMES[v as keyof typeof VIEW_NAMES]}><h3>{VIEW_NAMES[v as keyof typeof VIEW_NAMES]}</h3><TrackerView {...p} view={v}/></section>)}
   <TrackerCompare doc={p.doc} t={t} trackers={trackers} today={p.today}/>
   {(onEdit||onArchive)&&<div className="trk-panel-actions">{onEdit&&<button onClick={onEdit}>Edit tracker</button>}{onArchive&&<button onClick={onArchive}>{t.enabled?'Archive':'Restore'}</button>}</div>}
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}

export function CalendarStats({doc,anchor,today,weekStart,onAnchor,onManageWorkdays,onManageTrackers,onNewTracker,onEditTracker,onChange,onOpenDay}:{doc:Workspace;anchor:string;today:string;weekStart:0|1;onAnchor:(d:string)=>void;onManageWorkdays:()=>void;onManageTrackers:()=>void;onNewTracker:()=>void;onEditTracker:(id:string)=>void;onChange:(update:(d:Workspace)=>Workspace)=>void;onOpenDay:(d:string)=>void}){
 const [period,setPeriodState]=useState<Period>(readPeriod);
 const setPeriod=(p:Period)=>{setPeriodState(p);try{localStorage.setItem(accountLocalKey('calendar-stats-period'),p);}catch{}};
 const {start,end}=periodBounds(anchor,period,weekStart),prev=periodBounds(shiftPeriod(anchor,period,-1),period,weekStart);
 const w=workdaysV2(doc,today),[picked,setPicked]=useState<string|null>(null),[error,setError]=useState('');
 const trackers=useMemo(()=>allTrackers(doc),[doc.web.dailyTrackers,doc.web.trackers]);
 const pastDaily=useMemo(()=>new Set(trackerList(doc).past.map((t:any)=>t.id)),[doc.web.dailyTrackers]);
 const active=trackers.filter((t:any)=>t.enabled),past=trackers.filter((t:any)=>!t.enabled&&(t.source==='custom'||pastDaily.has(t.id)));
 const change=(fn:(d:Workspace)=>Workspace)=>{try{onChange(fn);setError('');}catch(e){setError((e as Error).message);}};
 const props=(t:any):TrackerViewProps=>({doc,t,view:t.view,anchor,start,end,prevStart:prev.start,prevEnd:prev.end,period,today,weekStart,onOpenDay});
 const pickedT=trackers.find((t:any)=>t.id===picked);
 const split=useMemo(()=>w.enabled?splitFor(w,start,end,today):null,[doc.web.workdays,start,end,today]);
 const logged=useMemo(()=>datesIn(start,end<today?end:today).filter(d=>active.some((t:any)=>valueOn(doc,t,d)!==null)).length,[doc.web.dailyTrackers,doc.web.trackers,start,end,today,active.length]);
 const daysSoFar=start>today?0:datesIn(start,end<today?end:today).length;
 const summary=[active.length?`Logged ${logged} of ${daysSoFar} days`:'',split&&split.share!==null?`${split.share}% office`:'',...active.map((t:any)=>{if(t.type==='choice'){const s=choiceStats(doc,t,start,end,today);return s?.top?`${t.label} mostly ${s.top.label}`:'';}if(!t.goal)return '';const g=goalProgress(doc,t,today,today,weekStart);return g&&g.met?`${t.label} goal met`:'';})].filter(Boolean).join(' · ');
 return <div className="cal3-stats">
  <div className="cal3-stats-head">
   <h2>{periodLabel(anchor,period,weekStart)}</h2>
   <div className="cal3-periods" role="group" aria-label="Period">{(PERIODS as Period[]).map(p=><button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{PERIOD_NAMES[p]}</button>)}</div>
   <button className="icon-button" aria-label={'Previous '+period} onClick={()=>onAnchor(shiftPeriod(anchor,period,-1))}><Icon name="back" size={16}/></button>
   <button className="icon-button" aria-label={'Next '+period} onClick={()=>onAnchor(shiftPeriod(anchor,period,1))}><Icon name="forward" size={16}/></button>
  </div>
  {summary&&<p className="cal3-stats-summary">{summary}</p>}
  <div className="cal3-cards">
   {w.enabled&&<WorkdaysCard doc={doc} start={start} end={end} period={period} today={today} onManage={onManageWorkdays} onOpenDay={onOpenDay}/>}
   {active.map((t:any)=><TrackerCard key={t.id} {...props(t)} onPick={()=>setPicked(t.id)} onView={v=>change(d=>setTrackerView(d,t.id,v))}/>)}
   <div className="cal3-card cal3-card-add"><strong>{active.length?'Add a tracker':'Track something'}</strong><span>Gym, sleep, reading, water, mood or your own: yes/no, choice, number or time.</span><span className="trk-add-actions"><button className="cal3-card-action" onClick={onNewTracker}>New tracker</button><button className="cal3-settings-link" onClick={onManageTrackers}>Manage trackers</button></span></div>
  </div>
  {error&&<p role="alert">{error}</p>}
  {past.length>0&&<details className="cal3-past"><summary>Past trackers · {past.length}</summary><div className="cal3-cards">{past.map((t:any)=><TrackerCard key={t.id} {...props(t)} onPick={()=>setPicked(t.id)} onView={v=>change(d=>setTrackerView(d,t.id,v))}/>)}</div></details>}
  {pickedT&&<TrackerPanel p={props(pickedT)} trackers={trackers} onClose={()=>setPicked(null)} onEdit={pickedT.source==='custom'?()=>{setPicked(null);onEditTracker(pickedT.id);}:undefined} onArchive={pickedT.source==='custom'?()=>change(d=>archiveTracker(d,pickedT.id,pickedT.enabled)):undefined}/>}
  <p className="cal3-muted cal3-stats-foot">Days you didn't log are shown as gaps, never counted as an answer. Stats are worked out on this device.</p>
 </div>;
}
