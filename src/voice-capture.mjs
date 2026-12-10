// Voice to structured notes (docs/INBOX.md → "Speak or paste"). A transcript (dictated or pasted) is split into
// short items and each is sorted into a task, an event or a note using the same date parser as quick add.
// Nothing is saved until the person reviews the list. Pure: no network, works offline and for guests.
import {parseQuickTask} from './natural-date.mjs';
import {quickAddTask} from './tasks.mjs';
import {saveCalendarEvent} from './calendar-events.mjs';
import {startInboxCapture} from './inbox.mjs';

const LEADS=/^(?:(?:and|so|okay|ok|um+|uh+|also|then|plus)(?:[,\s]+|$))+/i;
const REMIND=/^(?:please\s+)?(?:remind me(?:\s+to)?|set a reminder(?:\s+to)?|reminder(?:\s+to)?)\s+/i;
const TASK_LEAD=/^(?:i\s+(?:need|have|must|should|want)\s+to|need\s+to|have\s+to|got\s+to|gotta|remember\s+to|don'?t\s+forget\s+to|todo|to\s+do|task)[:\s]+/i;
const TASK_VERB=/^(?:buy|call|email|text|message|send|finish|write|book|pay|pick\s+up|fix|schedule|prepare|review|submit|clean|order|read|reply|renew|cancel|check|ask|update|plan|draft|print|return|follow\s+up)\b/i;
const EVENT_WORD=/\b(?:meeting|appointment|interview|dentist|doctor|lunch|dinner|breakfast|coffee|call\s+with|flight|class|lecture|exam|party|birthday|wedding|session|standup|stand-up|webinar)\b/i;

/** Splits a transcript into short items: sentence ends, new lines, semicolons and "and then" / "also". */
export function splitTranscript(text){
 return String(text||'').replace(/\r/g,'')
  .split(/(?<=[.!?])\s+|\n+|;\s*|,?\s+(?:and then|and also|also|then|after that)\s+/i)
  .map(s=>s.replace(LEADS,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim())
  .filter(s=>s.length>1);
}

/**
 * Sorts one item. Returns {kind:'task'|'event'|'note', text, input, date, time, minutes, priority, repeat}.
 * Reminders and appointment words with a date or time become events; action phrases, or a date on an action,
 * become tasks; everything else is a note.
 */
export function classifyItem(raw,today){
 let text=raw.trim(),kind='note';
 if(REMIND.test(text)){text=text.replace(REMIND,'');kind='event';}
 else if(TASK_LEAD.test(text)){text=text.replace(TASK_LEAD,'');kind='task';}
 // Spoken priority ("high priority", "urgent") becomes quick add's !high/!medium/!low.
 text=text.replace(/\b(high|medium|low)\s+priority\b/i,(m,l)=>'!'+l.toLowerCase()).replace(/\burgent(?:ly)?\b/i,'!high');
 const p=parseQuickTask(text,today);
 const timed=!!(p.scheduledDate||p.taskStartTime||p.dueDate);
 if(kind==='note'){
  if(EVENT_WORD.test(text)&&timed)kind='event';
  else if(TASK_VERB.test(text)||p.taskPriority!==undefined||p.dueDate)kind='task';
 }
 const title=(p.title||text).replace(/^\w/,c=>c.toUpperCase());
 return {kind,text:title,input:text,date:p.scheduledDate||p.dueDate||'',time:p.taskStartTime||'',minutes:p.taskBlockMinutes||0,priority:p.taskPriority||0,repeat:p.taskRepeat||''};
}

/** The review list for a transcript. Each item gets a stable id so edits in the list keep their place. */
export function structureTranscript(text,today,uuid=()=>crypto.randomUUID()){
 return splitTranscript(text).map(s=>({id:uuid(),...classifyItem(s,today)}));
}

/**
 * Saves reviewed items in one change: tasks through quick add (so dates, times and priority parse the same way),
 * events as Calendar reminders (date required; today when none was said), notes as Inbox captures.
 */
export function applyVoiceItems(doc,items,today,uuid=()=>crypto.randomUUID()){
 let next=doc;const counts={task:0,event:0,note:0};
 for(const item of items){
  const text=String(item.text||'').trim();if(!text)continue;
  if(item.kind==='task'){next=quickAddTask(next,item.input&&item.input.toLowerCase().includes(text.toLowerCase().slice(0,12))?item.input:text,today,{id:uuid()}).doc;counts.task++;}
  else if(item.kind==='event'){next=saveCalendarEvent(next,{title:text.slice(0,160),kind:'appointment',date:item.date||today,time:item.time||'',repeat:'none',leadDays:0,notes:'From voice capture'},uuid);counts.event++;}
  else{next=startInboxCapture(next,uuid(),text).doc;counts.note++;}
 }
 return {doc:next,counts};
}
