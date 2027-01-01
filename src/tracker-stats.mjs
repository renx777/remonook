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
/** Runs of goal periods met. The period in progress counts once met and never breaks a run; skipped weekdays don't either.
 * `free` (a Set of dates, see freeDates) holds days off: for daily goals a free day that was not met is skipped, not broken.
 * @param {Set<string>|null} [free] */
export function streak(doc,t,today,weekStart=1,free=null){
 const goal=effectiveGoal(t),first=firstLogged(doc,t);if(!goal||!first)return {current:0,best:0,per:goal?.per||'day'};
 const periods=[];let at=goalBounds(goal,first,weekStart).start;
 for(let i=0;at<=today&&i<4000;i++){const b=goalBounds(goal,at,weekStart);periods.push(b);at=addDaysIso(b.end,1);}
 const values=new Map(series(doc,t,periods[0].start,today,today).map(d=>[d.date,d]));
 let run=0,best=0,current=0;
 periods.forEach(b=>{
  let days=datesIn(b.start,b.end<today?b.end:today).map(d=>values.get(d)).filter(d=>d&&d.counts);
  if(free&&goal.per==='day')days=days.filter(d=>!free.has(d.date)||meets(goal,d.amount));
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

// ── Phase 3: comparisons. Observations only: how one tracker looked on days grouped by another (or by Workdays).
// Shown only when every group has at least COMPARE_MIN days where both were logged. Never worded as a cause. ──
import {workdaysV2} from './workdays-v2.mjs';
export const COMPARE_DAYS=90,COMPARE_MIN=10;
/** Splits dates into two named groups by another tracker's value (or Workdays office/home records). */
function grouping(doc,b,dates,today){
 if(b.kind==='workdays'){
  const w=workdaysV2(doc,today);if(!w.enabled)return null;
  const mode=d=>{const a=w.entries?.[d]?.actual;if(!a)return null;const m=[a.am?.mode,a.pm?.mode];return m[0]&&m[0]===m[1]?m[0]:null;};
  return {name:'Workdays',labels:['office days','home days'],of:d=>({WFO:0,WFH:1})[mode(d)]??null};
 }
 const vals=new Map(dates.map(d=>[d,valueOn(doc,b,d)]).filter(([,v])=>v!==null));if(!vals.size)return null;
 if(b.type==='yesno')return {name:b.label,labels:[`days with ${b.label}`,`days without ${b.label}`],of:d=>vals.has(d)?(vals.get(d)?0:1):null};
 if(b.type==='choice'){const counts={};for(const v of vals.values())counts[v]=(counts[v]||0)+1;const order=Object.keys(b.options),top=Object.entries(counts).sort((x,y)=>y[1]-x[1]||order.indexOf(x[0])-order.indexOf(y[0]))[0][0];
  return {name:b.label,labels:[`${b.label} “${b.options[top]}” days`,`other ${b.label} days`],of:d=>vals.has(d)?(vals.get(d)===top?0:1):null};}
 const sorted=[...vals.values()].map(v=>amountOf(b,v)).sort((x,y)=>x-y),median=sorted[Math.floor(sorted.length/2)];
 const fmt=b.type==='duration'?(m=>{const h=Math.floor(m/60),r=m%60;return h?(r?`${h}h ${r}m`:`${h}h`):`${r}m`;}):(n=>`${+n.toFixed(1)}${b.unit?' '+b.unit:''}`);
 return {name:b.label,labels:[`days with ${b.label} ${fmt(median)} or more`,`days with less ${b.label}`],of:d=>vals.has(d)?(amountOf(b,vals.get(d))>=median?0:1):null};
}
/** A tracker's figure for a set of days: Yes share, average amount, or the share of its most common answer. */
function measure(t,values,topOption){
 if(!values.length)return null;
 if(t.type==='yesno')return values.filter(Boolean).length/values.length;
 if(t.type==='choice')return values.filter(v=>v===topOption).length/values.length;
 return values.reduce((s,v)=>s+amountOf(t,v),0)/values.length;
}
/**
 * How tracker `a` looked on each group of days set by `b` over the last COMPARE_DAYS days.
 * Returns null unless both groups have COMPARE_MIN or more days with `a` logged.
 */
export function compareTrackers(doc,a,b,today,days=COMPARE_DAYS){
 const dates=datesIn(addDaysIso(today,-(days-1)),today),g=grouping(doc,b,dates,today);if(!g)return null;
 const aVals=new Map(dates.map(d=>[d,valueOn(doc,a,d)]).filter(([,v])=>v!==null));
 let topOption=null;if(a.type==='choice'){const c={},order=Object.keys(a.options);for(const v of aVals.values())c[v]=(c[v]||0)+1;topOption=Object.entries(c).sort((x,y)=>y[1]-x[1]||order.indexOf(x[0])-order.indexOf(y[0]))[0]?.[0]??null;}
 const groups=[[],[]];for(const [d,v] of aVals){const i=g.of(d);if(i===0||i===1)groups[i].push(v);}
 if(groups.some(x=>x.length<COMPARE_MIN))return null;
 const values=groups.map(x=>measure(a,x,topOption));
 return {a:a.id,b:b.id||'workdays',by:g.name,labels:g.labels,counts:groups.map(x=>x.length),values,
  kind:a.type==='yesno'?'share':a.type==='choice'?'answer':'average',answer:topOption?a.options[topOption]:null,gap:Math.abs(values[0]-values[1])/(a.type==='yesno'||a.type==='choice'?1:Math.max(values[0],values[1])||1)};
}
/** Every comparison for `a` that has enough data, largest relative gap first. */
export function comparisonsFor(doc,a,trackers,today,days=COMPARE_DAYS){
 const others=[...trackers.filter(t=>t.id!==a.id&&t.enabled),{kind:'workdays',id:'workdays',label:'Workdays'}];
 return others.map(b=>compareTrackers(doc,a,b,today,days)).filter(Boolean).sort((x,y)=>y.gap-x.gap);
}

/** Days off from Workdays between start and end: public holidays and full days of leave (recorded or planned).
 * Empty when Workdays is off. Used by the Habits screen so leave and holidays keep a streak. */
export function freeDates(doc,start,end,today){
 const w=workdaysV2(doc,today),out=new Set();if(!w.enabled)return out;
 for(const [date,name] of Object.entries(w.holidays||{}))if(date>=start&&date<=end&&name)out.add(date);
 for(const [date,e] of Object.entries(w.entries||{})){if(date<start||date>end)continue;const slots=(date<=today&&e?.actual)||e?.plan;if(slots?.am?.mode==='Leave'&&slots?.pm?.mode==='Leave')out.add(date);}
 return out;
}
