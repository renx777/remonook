// Views for one tracker in Calendar Stats (docs/CALENDAR.md): heatmap, month calendar, streak, goal ring,
// bars, trend and breakdown. Each tracker is drawn in its own hue (one-hue ramp, light → strong), so identity
// never rests on colour alone: the card names the tracker. Every cell, bar and point has an accessible label.
import {useMemo,useState} from 'react';
import type {Workspace} from './data';
import {longDate} from './workdays-stats';
import {datesIn,series,periodTotal,goalProgress,streak,barsFor,trendPoints,intensity,monthCells,weekdayLetters,choiceStats,choiceChange,comparisonsFor,COMPARE_DAYS,COMPARE_MIN} from './tracker-stats.mjs';
import {fmtValue,fmtMinutes,fmtGoal,VIEW_NAMES} from './trackers.mjs';

export type Period='week'|'month'|'quarter'|'year';
export type TrackerViewProps={doc:Workspace;t:any;view:string;anchor:string;start:string;end:string;prevStart:string;prevEnd:string;period:Period;today:string;weekStart:0|1;onOpenDay:(d:string)=>void};
const PERIOD_WORD:Record<Period,string>={week:'week',month:'month',quarter:'quarter',year:'year'};
const shortDate=(d:string)=>longDate(d,{weekday:'short',day:'numeric',month:'short'});
/** One hue, stepped toward the surface: strength 0–1. */
export const tint=(strength:number)=>`color-mix(in srgb, var(--trk) ${Math.round(strength*100)}%, var(--soft))`;
/** Choice options from strongest (first) to lightest (last), in the tracker's hue. */
export const optionTint=(i:number,n:number)=>tint(n<=1?1:1-0.65*i/(n-1));
const amountText=(t:any,n:number)=>t.type==='duration'?fmtMinutes(Math.round(n)):t.type==='yesno'?`${n} yes`:`${+n.toFixed(1)}${t.unit?' '+t.unit:''}`;

function rowsFor(start:string,end:string,period:Period){
 const days=datesIn(start,end);if(period==='week'||period==='month')return [{name:'',days}];
 const rows:{name:string;days:string[]}[]=[];for(const d of days){const key=d.slice(0,7);if(rows.at(-1)?.name!==key)rows.push({name:key,days:[]});rows.at(-1)!.days.push(d);}
 return rows.map(r=>({name:longDate(r.name+'-01',{month:'short'}),days:r.days}));
}
/** Fill and label for one day of any tracker. */
function dayLook(t:any,d:any,max:number,options?:any[]){
 if(d.future)return {label:'Upcoming',style:undefined,cls:' future'};
 if(d.value===null)return {label:d.counts?'Not logged':'Not counted',style:undefined,cls:d.counts?'':' off'};
 // Strong fills (60%+ of the hue) get surface-coloured text; lighter ones keep the text colour, in every theme.
 if(t.type==='choice'){const i=options!.findIndex(o=>o.id===d.value),n=options!.length,k=n<=1?1:1-0.65*i/(n-1);return {label:options![i]?.label||'',style:{background:tint(k)},cls:k>=0.6?' is-strong':''};}
 const k=intensity(t,d.amount,max)!;return {label:fmtValue(t,d.value),style:{background:tint(k)},cls:k>=0.6?' is-strong':''};
}

function Heatmap({doc,t,start,end,period,today,onOpenDay}:TrackerViewProps){
 const days=useMemo(()=>series(doc,t,start,end,today),[doc,t,start,end,today]),by=new Map(days.map((d:any)=>[d.date,d]));
 const max=Math.max(0,...days.map((d:any)=>d.amount||0)),options=t.type==='choice'?Object.entries(t.options).map(([id,label])=>({id,label})):undefined;
 return <div className={'cal3-heat'+(period==='year'||period==='quarter'?' cal3-heat-small':'')} role="group" aria-label={`${t.label} by day`}>
  {rowsFor(start,end,period).map(r=><div className="cal3-heat-row" key={r.name||'all'}>{r.name&&<span className="cal3-heat-name">{r.name}</span>}<div className="cal3-heat-days">{r.days.map(date=>{const d:any=by.get(date),look=dayLook(t,d,max,options);return <button key={date} className={'cal3-heat-day'+look.cls+(date===today?' today':'')} style={look.style} title={`${longDate(date,{day:'numeric',month:'short'})}: ${look.label}`} aria-label={`${shortDate(date)}: ${look.label}`} onClick={()=>onOpenDay(date)}/>;})}</div></div>)}
 </div>;
}

function MonthCalendar({doc,t,anchor,today,weekStart,onOpenDay}:TrackerViewProps){
 const cells=monthCells(anchor,weekStart),days=useMemo(()=>series(doc,t,cells[0].date,cells.at(-1)!.date,today),[doc,t,anchor,today,weekStart]);
 const by=new Map(days.map((d:any)=>[d.date,d])),max=Math.max(0,...days.map((d:any)=>d.amount||0)),options=t.type==='choice'?Object.entries(t.options).map(([id,label])=>({id,label})):undefined;
 return <div className="trk-month" role="group" aria-label={`${t.label}, ${longDate(anchor.slice(0,7)+'-01',{month:'long',year:'numeric'})}`}>
  {weekdayLetters(weekStart).map((l:string,i:number)=><span key={'h'+i} className="trk-month-head" aria-hidden="true">{l}</span>)}
  {cells.map((c:any)=>{const d:any=by.get(c.date),look=dayLook(t,d,max,options),filled=!!look.style;return <button key={c.date} className={'trk-month-day'+(c.inMonth?'':' out')+(filled?' is-filled':'')+(c.date===today?' today':'')+look.cls} style={look.style} aria-label={`${shortDate(c.date)}: ${look.label}`} title={look.label} onClick={()=>onOpenDay(c.date)}>{+c.date.slice(8)}</button>;})}
 </div>;
}

function Streak({doc,t,today,weekStart}:TrackerViewProps){
 const s=useMemo(()=>streak(doc,t,today,weekStart),[doc,t,today,weekStart]),unit={day:'day',week:'week',month:'month'}[s.per as 'day'];
 return <div className="trk-streak"><p className="cal3-big">{s.current}</p><p className="cal3-muted">{unit}{s.current===1?'':'s'} in a row{t.goal?` meeting “${fmtGoal(t)}”`:''}</p><p className="cal3-work-counts">Best: <b>{s.best}</b> {unit}{s.best===1?'':'s'}</p></div>;
}

function Ring({doc,t,today,weekStart}:TrackerViewProps){
 const date=today; // the goal period in progress
 const g=useMemo(()=>goalProgress(doc,t,date,today,weekStart),[doc,t,date,today,weekStart]);if(!g)return <p className="cal3-muted">Set a goal to see progress.</p>;
 const r=34,c=2*Math.PI*r,word={day:'today',week:'this week',month:'this month'}[g.per as 'day'];
 const amount=g.amount===null?'–':t.type==='duration'?fmtMinutes(g.amount):String(+(+g.amount).toFixed(1));const target=t.type==='duration'?fmtMinutes(g.target):String(g.target);
 return <div className="trk-ring"><svg viewBox="0 0 84 84" width="84" height="84" role="img" aria-label={`${t.label}: ${amount} of ${target} ${word}${g.met?', goal met':''}`}><circle cx="42" cy="42" r={r} fill="none" stroke="var(--soft)" strokeWidth="8"/><circle cx="42" cy="42" r={r} fill="none" stroke="var(--trk)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c*g.ratio} ${c}`} transform="rotate(-90 42 42)"/></svg>
  <div><p className="trk-ring-value"><b>{amount}</b> / {target}{t.unit&&t.type==='number'?' '+t.unit:''}</p><p className="cal3-muted">{g.comparison==='atMost'?'at most · ':''}{word}{g.met?' · goal met ✓':''}</p></div></div>;
}

function Bars({doc,t,anchor,period,today,weekStart}:TrackerViewProps){
 const bars=useMemo(()=>barsFor(doc,t,anchor,period,today,weekStart),[doc,t,anchor,period,today,weekStart]);
 const daily=period==='week'||period==='month',goalLine=t.goal&&((daily&&t.goal.per==='day')||(period==='quarter'&&t.goal.per==='week')||(period==='year'&&t.goal.per==='month'))?t.goal.value:null;
 const max=Math.max(goalLine||0,...bars.map((b:any)=>b.total),t.type==='yesno'&&daily?1:0)||1,W=320,H=110,gap=2,bw=(W-gap*(bars.length-1))/bars.length;
 return <figure className="trk-bars"><svg viewBox={`0 0 ${W} ${H+16}`} role="group" aria-label={`${t.label} per ${daily?'day':period==='quarter'?'week':'month'}`}>
  {goalLine!==null&&<line x1="0" x2={W} y1={H-(H-6)*goalLine/max} y2={H-(H-6)*goalLine/max} className="trk-goal-line"/>}
  {bars.map((b:any,i:number)=>{const h=b.total?Math.max(3,(H-6)*b.total/max):0,x=i*(bw+gap),label=`${b.start===b.end?shortDate(b.start):`${longDate(b.start,{day:'numeric',month:'short'})} – ${longDate(b.end,{day:'numeric',month:'short'})}`}: ${b.future?'upcoming':b.logged?amountText(t,b.total):'not logged'}`;
   return <g key={b.start}><rect className="trk-bar-hit" x={x} y="0" width={bw+gap} height={H}><title>{label}</title></rect>{h>0&&<path d={`M${x},${H}V${H-h+Math.min(4,bw/2,h)}q0,-${Math.min(4,h)} ${Math.min(4,bw/2)},-${Math.min(4,h)}H${x+bw-Math.min(4,bw/2)}q${Math.min(4,bw/2)},0 ${Math.min(4,bw/2)},${Math.min(4,h)}V${H}Z`} fill="var(--trk)" role="img" aria-label={label}><title>{label}</title></path>}
    {(bars.length<=12||i%Math.ceil(bars.length/8)===0)&&<text x={x+bw/2} y={H+12} className="trk-axis" textAnchor="middle">{b.label}</text>}</g>;})}
 </svg>{goalLine!==null&&<figcaption className="cal3-muted">Line: goal {t.type==='duration'?fmtMinutes(goalLine):goalLine}{t.unit&&t.type==='number'?' '+t.unit:''}</figcaption>}</figure>;
}

function Trend({doc,t,start,end,today}:TrackerViewProps){
 const pts=useMemo(()=>trendPoints(doc,t,start,end,today),[doc,t,start,end,today]),W=320,H=110;
 const vals=pts.flatMap((p:any)=>[p.value,p.avg]).filter((v:any)=>v!==null) as number[],goal=t.goal?.per==='day'?t.goal.value:null;
 if(!vals.length)return <p className="cal3-muted">Nothing logged in this period yet.</p>;
 const max=Math.max(goal||0,...vals)||1,x=(i:number)=>pts.length<2?W/2:i*W/(pts.length-1),y=(v:number)=>H-4-(H-8)*v/max;
 const line=pts.map((p:any,i:number)=>p.avg===null?null:`${x(i)},${y(p.avg)}`).filter(Boolean).join(' ');
 return <figure className="trk-trend"><svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${t.label}: daily values and 7-day average`}>
  {goal!==null&&<line x1="0" x2={W} y1={y(goal)} y2={y(goal)} className="trk-goal-line"/>}
  <polyline points={line} fill="none" stroke="var(--trk)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
  {pts.map((p:any,i:number)=>p.value!==null&&<circle key={p.date} cx={x(i)} cy={y(p.value)} r="4" className="trk-dot"><title>{`${shortDate(p.date)}: ${fmtValue(t,p.value)}${p.avg!==null?` · 7-day average ${amountText(t,p.avg)}`:''}`}</title></circle>)}
 </svg><figcaption className="cal3-muted">Dots: days · line: 7-day average{goal!==null?` · dashed: goal ${t.type==='duration'?fmtMinutes(goal):goal}`:''}</figcaption></figure>;
}

function Breakdown({doc,t,start,end,prevStart,prevEnd,period,today}:TrackerViewProps){
 const now=useMemo(()=>choiceStats(doc,t,start,end,today),[doc,t,start,end,today]),before=useMemo(()=>choiceStats(doc,t,prevStart,prevEnd,today),[doc,t,prevStart,prevEnd,today]);
 if(!now)return null;const n=now.options.length,change=choiceChange(now,before);
 if(!now.logged)return <p className="cal3-muted">Nothing logged in this period yet.</p>;
 return <>
  <div className="cal3-breakdown" role="img" aria-label={now.options.map((o:any)=>`${o.label} ${o.count}`).join(', ')}>{now.options.map((o:any,i:number)=>o.count>0&&<i key={o.id} style={{flex:o.count,background:optionTint(i,n)}}/>)}</div>
  <p className="cal3-counts">{now.options.map((o:any,i:number)=><span key={o.id}><i style={{background:optionTint(i,n)}} aria-hidden="true"/><b>{o.count}</b> {o.label}</span>)}{now.open>0&&<span className="cal3-muted">· {now.open} not logged</span>}</p>
  {change&&change.enough&&<p className="cal3-muted">{change.label}: {change.now}% of logged days (previous {PERIOD_WORD[period]} {change.before}%)</p>}
 </>;
}

/** Totals line under a card: logged days, totals or averages, and goal progress. */
export function TrackerTotals(p:TrackerViewProps){
 const {doc,t,start,end,today,weekStart}=p;
 const days=useMemo(()=>series(doc,t,start,end,today),[doc,t,start,end,today]),total=periodTotal(t,days),open=days.filter((d:any)=>!d.future&&d.counts&&d.value===null).length;
 const g=useMemo(()=>t.goal?goalProgress(doc,t,today,today,weekStart):null,[doc,t,today,weekStart]);
 if(t.type==='choice')return null;
 const parts=[t.type==='yesno'?`${total.yes} yes · ${total.no} no`:total.logged?`${amountText(t,total.total)} total · ${amountText(t,total.average??0)} a logged day`:'',open?`${open} not logged`:''].filter(Boolean);
 return <p className="cal3-counts">{parts.join(' · ')||'Nothing logged in this period yet.'}{g&&<span className={'cal3-status '+(g.met?'is-met':'')}>{g.amount===null?'–':t.type==='duration'?fmtMinutes(g.amount):+(+g.amount).toFixed(1)}/{t.type==='duration'?fmtMinutes(g.target):g.target} {({day:'today',week:'this week',month:'this month'} as any)[g.per]}</span>}</p>;
}

export function TrackerView(p:TrackerViewProps){
 switch(p.view){
  case 'month':return <MonthCalendar {...p}/>;
  case 'streak':return <Streak {...p}/>;
  case 'ring':return <Ring {...p}/>;
  case 'bars':return <Bars {...p}/>;
  case 'trend':return <Trend {...p}/>;
  case 'breakdown':return <><Breakdown {...p}/><Heatmap {...p}/></>;
  default:return <Heatmap {...p}/>;
 }
}
/** Observations: how this tracker looked on days grouped by another tracker or by Workdays. Collapsed by default. */
export function TrackerCompare({doc,t,trackers,today}:{doc:Workspace;t:any;trackers:any[];today:string}){
 const [open,setOpen]=useState(false);
 const rows=useMemo(()=>open?comparisonsFor(doc,t,trackers,today):[],[open,doc,t,trackers,today]);
 const fmt=(c:any,v:number)=>c.kind==='average'?amountText(t,v):`${Math.round(v*100)}%`;
 const lead=(c:any)=>c.kind==='share'?`${t.label}: Yes on`:c.kind==='answer'?`${t.label}: “${c.answer}” on`:`${t.label}: ${t.type==='duration'?'':'about '}`;
 return <details className="trk-compare" onToggle={e=>setOpen((e.target as HTMLDetailsElement).open)}>
  <summary>Compare with other trackers</summary>
  {open&&(rows.length?<ul>{rows.map((c:any)=>{const max=c.kind==='average'?Math.max(...c.values)||1:1;
   return <li key={c.b}><p>{c.kind==='average'?<>{lead(c)}<b>{fmt(c,c.values[0])}</b> on {c.labels[0]} vs <b>{fmt(c,c.values[1])}</b> on {c.labels[1]}</>:<>{lead(c)} <b>{fmt(c,c.values[0])}</b> of {c.labels[0]} vs <b>{fmt(c,c.values[1])}</b> of {c.labels[1]}</>}<small className="cal3-muted"> · {c.counts[0]} and {c.counts[1]} days</small></p>
    <div className="trk-compare-bars" aria-hidden="true">{c.values.map((v:number,i:number)=><span key={i}><i style={{width:`${Math.max(2,v/max*100)}%`,background:i?tint(0.45):'var(--trk)'}}/></span>)}</div></li>;})}</ul>
   :<p className="cal3-muted">Not enough days yet. A comparison appears when each group has at least {COMPARE_MIN} days logged in the last {COMPARE_DAYS}.</p>)}
  {open&&rows.length>0&&<p className="cal3-muted trk-compare-note">Observations from the last {COMPARE_DAYS} days, each group with at least {COMPARE_MIN} logged days. They show what went together, not what caused what.</p>}
 </details>;
}
export {VIEW_NAMES};
