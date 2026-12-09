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
export function choiceStats(doc,trackerId,start,end,today){
 const t=dailyTrackers(doc),def=t.definitions[trackerId];if(!def)return null;
 const options=Object.entries(def.options).map(([id,label],index)=>({id,label,index,count:0}));
 const byId=new Map(options.map(o=>[o.id,o]));let logged=0,open=0;const days=[];
 for(const date of datesIn(start,end)){const v=t.entries[date]?.[trackerId]||null,past=date<=today;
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
