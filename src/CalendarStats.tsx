// Calendar Stats: one card per tracker for a week, month, quarter or year. Workdays is the first card
// (share and target, split, leave left, plans to confirm); each daily tracker shows how often each answer
// was logged, with unlogged days as gaps. Everything is computed on this device. Docs: docs/CALENDAR.md.
import {useMemo,useState} from 'react';
import type {Workspace} from './data';
import {Icon} from './icons';
import {workdaysV2,leaveBalances} from './workdays-v2.mjs';
import {dayInfo,splitFor,primaryTarget,statusFor,fmtDays,longDate} from './workdays-stats';
import {PERIODS,periodBounds,shiftPeriod,periodLabel,datesIn,trackerList,choiceStats,choiceChange,optionShades} from './tracker-stats.mjs';
import {accountLocalKey} from './data';
import './calendar-v3.css';

type Period='week'|'month'|'quarter'|'year';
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

function TrackerCard({doc,id,start,end,prevStart,prevEnd,period,today,onOpenDay}:{doc:Workspace;id:string;start:string;end:string;prevStart:string;prevEnd:string;period:Period;today:string;onOpenDay:(d:string)=>void}){
 const now=useMemo(()=>choiceStats(doc,id,start,end,today),[doc.web.dailyTrackers,id,start,end,today]);
 const before=useMemo(()=>choiceStats(doc,id,prevStart,prevEnd,today),[doc.web.dailyTrackers,id,prevStart,prevEnd,today]);
 if(!now)return null;
 const shades=optionShades(now.options.length),change=choiceChange(now,before);
 const rows=rowsFor(start,end,period),byDate=new Map(now.days.map((d:any)=>[d.date,d]));
 return <section className="cal3-card" aria-label={now.label}>
  <div className="cal3-card-head"><h2>{now.label}</h2>{!now.enabled&&<span className="cal3-muted">turned off</span>}</div>
  {now.logged>0?<>
   <div className="cal3-breakdown" role="img" aria-label={now.options.map((o:any)=>`${o.label} ${o.count}`).join(', ')}>{now.options.map((o:any,i:number)=>o.count>0&&<i key={o.id} style={{flex:o.count,background:shades[i]}}/>)}</div>
   <p className="cal3-counts">{now.options.map((o:any,i:number)=><span key={o.id}><i style={{background:shades[i]}} aria-hidden="true"/><b>{o.count}</b> {o.label}</span>)}{now.open>0&&<span className="cal3-muted">· {now.open} not logged</span>}</p>
   {change&&change.enough&&<p className="cal3-muted">{change.label}: {change.now}% of logged days (previous {PERIOD_NAMES[period].toLowerCase()} {change.before}%)</p>}
  </>:<p className="cal3-muted">Nothing logged in this period yet.</p>}
  <div className="cal3-heat cal3-heat-small" role="group" aria-label={`${now.label} by day`}>
   {rows.map(r=><div className="cal3-heat-row" key={r.name||'all'}>{r.name&&<span className="cal3-heat-name">{r.name}</span>}<div className="cal3-heat-days">{r.days.map(d=>{const v:any=byDate.get(d);const label=v?.option!=null?now.options[v.option].label:v?.future?'Upcoming':'Not logged';return <button key={d} className={'cal3-heat-day'+(v?.future?' future':'')} style={v?.option!=null?{background:shades[v.option]}:undefined} title={`${longDate(d,{day:'numeric',month:'short'})}: ${label}`} aria-label={`${longDate(d,{weekday:'short',day:'numeric',month:'short'})}: ${label}`} onClick={()=>onOpenDay(d)}/>;})}</div></div>)}
  </div>
 </section>;
}

export function CalendarStats({doc,anchor,today,weekStart,onAnchor,onManageWorkdays,onManageTrackers,onOpenDay}:{doc:Workspace;anchor:string;today:string;weekStart:0|1;onAnchor:(d:string)=>void;onManageWorkdays:()=>void;onManageTrackers:()=>void;onOpenDay:(d:string)=>void}){
 const [period,setPeriodState]=useState<Period>(readPeriod);
 const setPeriod=(p:Period)=>{setPeriodState(p);try{localStorage.setItem(accountLocalKey('calendar-stats-period'),p);}catch{}};
 const {start,end}=periodBounds(anchor,period,weekStart),prev=periodBounds(shiftPeriod(anchor,period,-1),period,weekStart);
 const w=workdaysV2(doc,today),{active,past}=useMemo(()=>trackerList(doc),[doc.web.dailyTrackers]);
 const split=useMemo(()=>w.enabled?splitFor(w,start,end,today):null,[doc.web.workdays,start,end,today]);
 const logged=useMemo(()=>{const entries=(doc.web.dailyTrackers as any)?.entries||{};return datesIn(start,end<today?end:today).filter(d=>Object.values(entries[d]||{}).some(Boolean)).length;},[doc.web.dailyTrackers,start,end,today]);
 const daysSoFar=start>today?0:datesIn(start,end<today?end:today).length;
 const summary=[active.length?`Logged ${logged} of ${daysSoFar} days`:'',split&&split.share!==null?`${split.share}% office`:'',...active.map((t:any)=>{const s=choiceStats(doc,t.id,start,end,today);return s?.top?`${t.label} mostly ${s.top.label}`:'';})].filter(Boolean).join(' · ');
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
   {active.map((t:any)=><TrackerCard key={t.id} doc={doc} id={t.id} start={start} end={end} prevStart={prev.start} prevEnd={prev.end} period={period} today={today} onOpenDay={onOpenDay}/>)}
   <button className="cal3-card cal3-card-add" onClick={onManageTrackers}><strong>{active.length||w.enabled?'Daily trackers':'Set up a tracker'}</strong><span>Turn trackers on or off, or add one: mood, exercise, energy or your own.</span></button>
  </div>
  {past.length>0&&<details className="cal3-past"><summary>Past trackers · {past.length}</summary><div className="cal3-cards">{past.map((t:any)=><TrackerCard key={t.id} doc={doc} id={t.id} start={start} end={end} prevStart={prev.start} prevEnd={prev.end} period={period} today={today} onOpenDay={onOpenDay}/>)}</div></details>}
  <p className="cal3-muted cal3-stats-foot">Days you didn't log are shown as gaps, never counted as an answer. Stats are worked out on this device.</p>
 </div>;
}
