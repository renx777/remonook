import {useMemo,useState} from 'react';
import {accountLocalKey} from './data-store';
import type {Workspace} from './data';
import {weeklyActivity} from './dashboard-review.mjs';
import {ChevronLeft,ChevronRight} from 'lucide-react';

const metrics={focus:'Focus minutes',reviews:'Reviews',reading:'Pages & passages',habits:'Habit check-ins'};
type Metric=keyof typeof metrics;
const dateLabel=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});

export function DashboardWeek({id,doc,today,weekStart,onCalendar}:{id:string;doc:Workspace;today:string;weekStart:0|1;onCalendar:(date:string)=>void}){
 const preference=accountLocalKey('dashboard-week:'+id);
 const [metric,setMetric]=useState<Metric>(()=>{
  try{
   const saved=localStorage.getItem(preference);
   if(saved&&Object.hasOwn(metrics,saved))return saved as Metric;
  }catch{}
  return 'focus';
 });
 function selectMetric(next:Metric){
  setMetric(next);
  try{localStorage.setItem(preference,next)}catch{/* The chart remains usable in memory. */}
 }
 const [offset,setOffset]=useState(0);
 const {days,previous,length}=useMemo(()=>weeklyActivity(doc,today,weekStart,offset),[doc,today,weekStart,offset]);
 const total=days.reduce((sum,d)=>sum+d[metric],0);
 const comparison=previous.reduce((sum,d)=>sum+d[metric],0);
 const peak=Math.max(1,...days.map(d=>d[metric]));
 const delta=Number((total-comparison).toFixed(1));
 return <div className="dash-week">
  <div className="dash-week-range">
   <button aria-label="Previous week" onClick={()=>setOffset(offset-1)}><ChevronLeft size={16}/></button>
   <span>{dateLabel(days[0].date)} – {dateLabel(days[6].date)}{offset ? ' · '+days[6].date.slice(0,4) : ''}</span>
   <button aria-label="Next week" disabled={!offset} onClick={()=>setOffset(offset+1)}><ChevronRight size={16}/></button>
   {!!offset&&<button onClick={()=>setOffset(0)}>This week</button>}
  </div>
  <div className="dash-week-total">
   <strong aria-live="polite">{Number(total.toFixed(1))}</strong>
   <select aria-label="Weekly metric" value={metric} onChange={e=>selectMetric(e.target.value as Metric)}>
    {Object.entries(metrics).map(([key,name])=><option key={key} value={key}>{name}</option>)}
   </select>
  </div>
  <small>{!total&&!comparison?'No activity recorded for this period':(delta>0?'+':'')+delta+' vs '+(length===7?'previous week':'same days last week')}</small>
  <div className="dash-week-days">
   {days.map(day=>{
    const date=new Date(day.date+'T12:00:00');
    const value=day.date>today?'–':Number(day[metric].toFixed(1));
    const label=date.toLocaleDateString(undefined,{dateStyle:'full'})+' · '+value+' '+metrics[metric];
    return <button key={day.date} aria-current={day.date===today?'date':undefined} title={label} aria-label={'Open Calendar for '+label} onClick={()=>onCalendar(day.date)}>
     <span>{value}</span><i><b style={{height:day[metric]/peak*100+'%'}}/></i>
     <span>{date.toLocaleDateString(undefined,{weekday:'narrow'})}</span>
    </button>
   })}
  </div>
 </div>;
}
