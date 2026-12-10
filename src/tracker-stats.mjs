// Calendar Stats and Month helpers (pure, no React). Periods, month grids that honour the chosen week
// start, and summaries of daily trackers. Unlogged days are gaps: they never count as an answer.
import {dailyTrackers} from './daily-trackers.mjs';

const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;
const parse=s=>new Date(s+'T12:00:00Z');
export const addDaysIso=(date,n)=>{const d=parse(date);d.setUTCDate(d.getUTCDate()+n);return iso(d);};
export const weekdayOf=date=>parse(date).getUTCDay();
export const PERIODS=['week','month','quarter','year'];

/** The week, month, quarter or year that holds `date`. weekStart: 0 = Sunday, 1 = Monday. */
export function periodBounds(date,period='month',weekStart=1){
 const d=parse(date),y=d.getUTCFullYear(),m=d.getUTCMonth();
 if(period==='week'){const back=(weekdayOf(date)-weekStart+7)%7,start=addDaysIso(date,-back);return {start,end:addDaysIso(start,6)};}
 if(period==='quarter'){const q=Math.floor(m/3)*3;return {start:iso(new Date(Date.UTC(y,q,1,12))),end:iso(new Date(Date.UTC(y,q+3,0,12)))};}
 if(period==='year')return {start:`${y}-01-01`,end:`${y}-12-31`};
 return {start:iso(new Date(Date.UTC(y,m,1,12))),end:iso(new Date(Date.UTC(y,m+1,0,12)))};
}
/** The same period one step earlier (-1) or later (+1), as an anchor date. */
export function shiftPeriod(date,period,step){
 if(period==='week')return addDaysIso(date,7*step);
 const d=parse(date),months={month:1,quarter:3,year:12}[period]||1;
 return iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+months*step,1,12)));
}
export function periodLabel(date,period,weekStart=1,locale){
 const {start,end}=periodBounds(date,period,weekStart),f=(s,o)=>parse(s).toLocaleDateString(locale,{timeZone:'UTC',...o});
 if(period==='week')return `${f(start,{day:'numeric',month:'short'})} – ${f(end,{day:'numeric',month:'short'})}`;
 if(period==='quarter')return `Q${Math.floor(parse(start).getUTCMonth()/3)+1} ${start.slice(0,4)}`;
 if(period==='year')return start.slice(0,4);
 return f(start,{month:'long',year:'numeric'});
}
export function datesIn(start,end){const out=[];for(let d=start;d<=end;d=addDaysIso(d,1))out.push(d);return out;}
/** Weekday initials in display order. */
export const weekdayLetters=(weekStart=1,locale)=>Array.from({length:7},(_,i)=>parse(addDaysIso('2026-11-01',(weekStart+i)%7)).toLocaleDateString(locale,{timeZone:'UTC',weekday:'narrow'}));
/** Whole weeks covering the month of `date`, starting on weekStart. */
export function monthCells(date,weekStart=1){
 const {start,end}=periodBounds(date,'month'),first=periodBounds(start,'week',weekStart).start,last=periodBounds(end,'week',weekStart).end;
 return datesIn(first,last).map(d=>({date:d,inMonth:d>=start&&d<=end}));
}

/** Daily trackers in display order: enabled first, then past (turned off) ones that have history. */
export function trackerList(doc){
 const t=dailyTrackers(doc),used=new Set();for(const values of Object.values(t.entries))for(const [id,v] of Object.entries(values||{}))if(v)used.add(id);
 const defs=Object.values(t.definitions);
 return {active:defs.filter(d=>d.enabled),past:defs.filter(d=>!d.enabled&&used.has(d.id))};
}
/** Answers for one tracker between start and end (only days up to today are counted as open). */
export function choiceStats(doc,tracker,start,end,today){
 // `tracker` is a daily tracker id or an entry of allTrackers() (custom Choice trackers too).
 const def=typeof tracker==='string'?(dailyTrackers(doc).definitions[tracker]&&{...dailyTrackers(doc).definitions[tracker],source:'daily',type:'choice'}):tracker;if(!def)return null;const trackerId=def.id;
 const options=Object.entries(def.options).map(([id,label],index)=>({id,label,index,count:0}));
 const byId=new Map(options.map(o=>[o.id,o]));let logged=0,open=0;const days=[];
 for(const date of datesIn(start,end)){const v=valueOn(doc,def,date),past=date<=today;
  if(v&&byId.has(v)){byId.get(v).count++;logged++;}else if(past)open++;
  days.push({date,option:v&&byId.has(v)?byId.get(v).index:null,future:!past});}
 const top=options.reduce((a,b)=>b.count>(a?.count??0)?b:a,null);
 return {id:trackerId,label:def.label,enabled:def.enabled,options,logged,open,days,top:top&&top.count?top:null};
}
/** "Good 5 → 7" style change against the previous period, for the most common answer. */
export function choiceChange(now,before){
 if(!now?.top||!before)return null;const prev=before.options.find(o=>o.id===now.top.id)?.count??0;
 const share=(n,total)=>total?Math.round(n/total*100):0;
 return {label:now.top.label,now:share(now.top.count,now.logged),before:share(prev,before.logged),enough:now.logged>=5&&before.logged>=5};
}
/** Shades for a choice tracker's options: first option strongest, last lightest (order = the owner's order). */
export function optionShades(count){const light=[190,222,214],dark=[34,82,76];return Array.from({length:count},(_,i)=>{const t=count===1?1:1-i/(count-1);const c=light.map((l,k)=>Math.round(l+(dark[k]-l)*t));return `rgb(${c.join(',')})`;});}

// ── Custom trackers (phase 2): amounts, goals, streaks, bars and trends. `t` is an entry of allTrackers(). ──
import {valueOn,trackersData} from './trackers.mjs';
/** A logged value as an amount: Yes = 1, No = 0, numbers and minutes as they are. Choice has no amount. */
export const amountOf=(t,v)=>v===null||v===undefined||t.type==='choice'?null:t.type==='yesno'?(v?1:0):v;
/** Whether a weekday counts for this tracker (Gym on weekdays only, for example). */
export const counts=(t,date)=>!t.days||t.days.includes(weekdayOf(date));
/** Per-day values between start and end; future days are marked, and unlogged days are gaps (null). */
export function series(doc,t,start,end,today){
 return datesIn(start,end).map(date=>{const value=date<=today?valueOn(doc,t,date):null;return {date,value,amount:amountOf(t,value),future:date>today,counts:counts(t,date)};});
}
/** Totals: logged days, Yes days (yes/no), sum and average per logged day (numbers and minutes). */
export function periodTotal(t,days){
 const logged=days.filter(d=>d.value!==null),total=logged.reduce((s,d)=>s+(d.amount??0),0);
 return {logged:logged.length,total,yes:t.type==='yesno'?total:undefined,no:t.type==='yesno'?logged.length-total:undefined,average:logged.length?total/logged.length:null};
}
/** The goal in force: an explicit goal, or for Yes/No, Number and Duration without one, "logged something that day". */
export const effectiveGoal=t=>t.goal||(t.type==='choice'?null:{per:'day',comparison:'atLeast',value:t.type==='yesno'?1:Number.MIN_VALUE});
export const meets=(goal,amount)=>amount!==null&&(goal.comparison==='atMost'?amount<=goal.value:amount>=goal.value);
const goalBounds=(goal,date,weekStart)=>goal.per==='day'?{start:date,end:date}:periodBounds(date,goal.per,weekStart);
/** Progress toward the goal in the goal period that holds `date`. */
export function goalProgress(doc,t,date,today,weekStart=1){
 const goal=t.goal;if(!goal)return null;const {start,end}=goalBounds(goal,date,weekStart);
 const days=series(doc,t,start,end,today).filter(d=>d.counts),logged=days.filter(d=>d.amount!==null);
 const amount=logged.length?logged.reduce((s,d)=>s+d.amount,0):(goal.comparison==='atMost'?null:0);
 return {per:goal.per,comparison:goal.comparison,start,end,amount,target:goal.value,met:meets(goal,amount),done:end<today,ratio:amount===null?0:goal.comparison==='atMost'?(amount<=goal.value?1:goal.value/amount):Math.min(1,goal.value?amount/goal.value:1)};
}
function firstLogged(doc,t){
 const entries=t.source==='daily'?{}:trackersData(doc).entries;let first=null;
 for(const [date,values] of Object.entries(entries))if(values?.[t.id]!==undefined&&values[t.id]!==null&&(!first||date<first))first=date;
 return first;
}
/** Runs of goal periods met. The period in progress counts once met and never breaks a run; skipped weekdays don't either. */
export function streak(doc,t,today,weekStart=1){
 const goal=effectiveGoal(t),first=firstLogged(doc,t);if(!goal||!first)return {current:0,best:0,per:goal?.per||'day'};
 const periods=[];let at=goalBounds(goal,first,weekStart).start;
 for(let i=0;at<=today&&i<4000;i++){const b=goalBounds(goal,at,weekStart);periods.push(b);at=addDaysIso(b.end,1);}
 const values=new Map(series(doc,t,periods[0].start,today,today).map(d=>[d.date,d]));
 let run=0,best=0,current=0;
 periods.forEach(b=>{
  const days=datesIn(b.start,b.end<today?b.end:today).map(d=>values.get(d)).filter(d=>d&&d.counts);
  const live=b.end>=today,logged=days.filter(d=>d.amount!==null);
  if(!days.length)return; // nothing counts in this period (for example a weekend for a weekday tracker)
  const amount=logged.length?logged.reduce((s,d)=>s+d.amount,0):null;
  if(meets(goal,goal.per==='day'?amount:amount??(goal.comparison==='atMost'?null:0))){run++;best=Math.max(best,run);}
  else if(!live)run=0;
 });
 current=run;
 return {current,best,per:goal.per};
}
/** Bars for the Stats period: days for a week or month, weeks for a quarter, months for a year. */
export function barsFor(doc,t,anchor,period,today,weekStart=1){
 const {start,end}=periodBounds(anchor,period,weekStart),out=[];
 const bucket=(s,e,label)=>{const days=series(doc,t,s,e,today),total=periodTotal(t,days);out.push({start:s,end:e,label,total:total.total,logged:total.logged,future:s>today});};
 if(period==='week'||period==='month')for(const d of datesIn(start,end))bucket(d,d,String(+d.slice(8)));
 else if(period==='quarter')for(let s=periodBounds(start,'week',weekStart).start;s<=end;s=addDaysIso(s,7))bucket(s<start?start:s,addDaysIso(s,6)>end?end:addDaysIso(s,6),String(+(s<start?start:s).slice(8)));
 else for(let m=0;m<12;m++){const s=`${start.slice(0,4)}-${pad(m+1)}-01`;bucket(s,periodBounds(s,'month').end,parse(s).toLocaleDateString(undefined,{timeZone:'UTC',month:'narrow'}));}
 return out;
}
/** Daily values with a 7-day rolling average over logged days (numbers and minutes). */
export function trendPoints(doc,t,start,end,today){
 const days=series(doc,t,addDaysIso(start,-6),end,today);
 return days.slice(6).map((d,i)=>{const win=days.slice(i,i+7).filter(x=>x.amount!==null);return {date:d.date,value:d.amount,avg:win.length&&!d.future?win.reduce((s,x)=>s+x.amount,0)/win.length:null};});
}
/** 0–1 strength of a day for heatmaps: Yes = 1, No = a faint mark, amounts against the goal or the period's best. */
export function intensity(t,amount,max){
 if(amount===null)return null;if(t.type==='yesno')return amount?1:0.12;
 const ref=t.goal&&t.goal.per==='day'&&t.goal.comparison==='atLeast'?t.goal.value:max;
 return ref?Math.max(0.15,Math.min(1,amount/ref)):1;
}
