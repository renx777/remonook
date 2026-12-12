import {taskCatalog,quickAddTask} from './tasks.mjs';
import {calendarEvents,eventsOnDate,occurrenceComplete,saveCalendarEvent} from './calendar-events.mjs';
import {startInboxCapture,processInbox} from './inbox.mjs';

export function dashboardDay(doc,date){
 const tasks=taskCatalog(doc,date).tasks.filter(t=>t.node.taskState==='TODO');
 const rows=tasks.map(({node,plan,deadline,inToday})=>{
  const scheduled=plan.taskPlanning==='ACTIVE'?plan.scheduledDate:'';
  const day=[deadline,scheduled].filter(Boolean).sort()[0]||'';
  return {id:node.id,title:node.text||'Untitled task',day,deadline,inToday,scheduled,
   minutes:plan.taskBlockMinutes,time:scheduled===date?plan.taskStartTime||'':'',type:'task'};
 }).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999'));
 const events=eventsOnDate(calendarEvents(doc),date).filter(e=>!occurrenceComplete(e,date))
  .map(e=>({id:e.id,title:e.title,time:e.time,type:'event',minutes:0,day:date,deadline:'',scheduled:''}));
 const items=[...rows.filter(r=>r.inToday),...events];
 const timed=items.filter(r=>r.time).sort((a,b)=>a.time.localeCompare(b.time));
 return {rows,timed,overdue:items.filter(r=>!r.time&&r.day<date),anytime:items.filter(r=>!r.time&&r.day===date),
  due:rows.filter(r=>r.deadline===date).length};
}

export function captureItem(doc,{kind,text,date,time,target},today,id=crypto.randomUUID()){
 const title=text.trim();
 if(!title)throw Error('Enter a title.');
 if(kind==='reminder'){
  if(title.length>160)throw Error('Keep the reminder title to 160 characters.');
  return {doc:saveCalendarEvent(doc,{kind:'other',title,date,time,repeat:'none',leadDays:0,notes:''},()=>id),id};
 }
 const result=kind==='task'?quickAddTask(doc,title,today,{id}):startInboxCapture(doc,id,title);
 if(target)result.doc=processInbox(result.doc,result.id,{kind:'file',target:target===':root:'?null:target});
 return result;
}
