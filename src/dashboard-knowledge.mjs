import {localDate} from './calendar-events.mjs';
import {shiftDay} from './dashboard.mjs';
import {stripTags} from './tags.mjs';
import {traitBulletIds} from './traits-block.mjs';
import {STUDY_SESSION,sessionQueue,separateFlashcardSession} from './study.mjs';

export const cleanTitle=text=>stripTags(String(text||'')).trim()||String(text||'').trim()||'Untitled';

export function pendingReview(doc){
 const stored=doc.tables.study_sessions.find(s=>s.id===STUDY_SESSION)||doc.tables.study_sessions[0];
 if(!stored)return null;
 const session=separateFlashcardSession(doc,stored);
 return session.cursor<sessionQueue(session).length?session:null;
}

export function reviewStats(logs,today,due){
 const daily=new Map(),times=[];
 for(const log of logs){
  if(!Number.isFinite(log.reviewedAtEpochMillis))continue;
  const date=localDate(new Date(log.reviewedAtEpochMillis));
  daily.set(date,(daily.get(date)||0)+1);
  const ms=log.responseTimeMillis;
  if(log.mode==='SPACED'&&ms>=500&&ms<=300000)times.push(ms);
 }
 let streak=0,day=daily.has(today)?today:shiftDay(today,-1);
 while(daily.has(day)){streak++;day=shiftDay(day,-1)}
 const week=Array.from({length:7},(_,i)=>shiftDay(today,i-6));
 const minutes=due&&times.length>=10?Math.ceil(times.reduce((a,b)=>a+b,0)/times.length*due/60000):null;
 return {week,counts:week.map(d=>daily.get(d)||0),streak,minutes};
}

// Derive suggestions from source records. No excerpts or titles are persisted.
export function memories(doc,today,anniversary=false){
 const notes=doc.tables.bullets,hidden=traitBulletIds(notes),byId=new Map(notes.map(n=>[n.id,n]));
 const quotes=new Map(Object.values(doc.web.readingHighlights||{}).filter(h=>!h.deleted&&h.quote).map(h=>[h.bulletId,h.quote]));
 const cutoff=shiftDay(today,-30),out=[];
 for(const n of notes){
  if(n.mirrorSourceId||hidden.has(n.id)||n.pageRole==='body'||n.codeLanguage||n.taskState==='TODO')continue;
  const meta=doc.web.noteTimes?.[n.id];
  const raw=anniversary?meta?.createdAt:meta?.updatedAt||meta?.createdAt;
  const date=anniversary&&n.journalDate?n.journalDate:Number.isFinite(raw)&&raw>0?localDate(new Date(raw)):'';
  if(!date&&(anniversary||!quotes.has(n.id)))continue;
  if(date>=today||(anniversary?date.slice(5)!==today.slice(5):date>cutoff))continue;
  const quote=quotes.get(n.id);
  const text=String(quote||stripTags(n.text||'')).trim();
  if(!text||(!anniversary&&!quote&&text.length<24))continue;
  const parent=byId.get(n.parentId);
  out.push({id:n.id,date,text,source:quote?'Book highlight':parent?cleanTitle(parent.text):'Notes'});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
