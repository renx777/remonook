// Custom trackers (Calendar phase 2, docs/CALENDAR.md): Yes/No, Choice, Number and Duration, with optional goals.
// Stored in the additive key web.trackers so older clients, which validate web.dailyTrackers strictly, are unaffected.
// Existing daily trackers stay in web.dailyTrackers and are read through allTrackers(); only their Stats view
// choice is kept here (views). Definitions are archived, never deleted, so synced entries always have a home.
import {validEventDate,saveCalendarEvent,removeCalendarEvent,calendarEvents,localDate,eventOnDate,occurrenceComplete,completeCalendarEvent} from './calendar-events.mjs';
import {dailyTrackers} from './daily-trackers.mjs';
import {dashboard as dashboardData} from './dashboard.mjs';

export const TRACKER_TYPES=['yesno','choice','number','duration'];
export const TYPE_NAMES={yesno:'Yes / No',choice:'Choice',number:'Number',duration:'Duration'};
export const COLORS=['teal','blue','violet','orange','rose','green'];
export const VIEWS=['heatmap','month','streak','ring','bars','trend','breakdown'];
export const VIEW_NAMES={heatmap:'Heatmap',month:'Month calendar',streak:'Streak',ring:'Goal ring',bars:'Bars',trend:'Trend',breakdown:'Breakdown'};
const LIMIT=40,ID=/^[a-zA-Z0-9-]{1,80}$/;
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const empty=()=>({version:1,definitions:{},entries:{},views:{},notes:{},settings:{}});
export const NOTE_LIMIT=500,WHY_LIMIT=80,ICON_LIMIT=16;
/** Habits screen choices, synced with the trackers. freeDays: Workdays leave and holidays keep streaks (on unless
 * turned off). dashboardHabits: what adding a Dashboard habit does: 'ask' (default) or 'auto' (make it a tracker). */
export const HABIT_SETTINGS={freeDays:'boolean',dashboardHabits:['ask','auto'],look:['glass','tonal']};
export const trackersData=doc=>{const t=doc?.web?.trackers;return t?{...empty(),...t}:empty();};

function checkGoal(goal){
 if(goal===undefined)return;
 if(!plain(goal)||!['day','week','month'].includes(goal.per)||!['atLeast','atMost'].includes(goal.comparison)||typeof goal.value!=='number'||!Number.isFinite(goal.value)||goal.value<0||goal.value>1e6)throw Error('Set the goal as a number for a day, week or month.');
}
export function checkValue(def,value){
 if(value===null)return;
 const ok=def.type==='yesno'?typeof value==='boolean'
  :def.type==='choice'?typeof value==='string'&&Object.hasOwn(def.options||{},value)
  :def.type==='number'?typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1e6
  :Number.isInteger(value)&&value>=0&&value<=1440;
 if(!ok)throw Error(`Invalid value for ${def.label}.`);
}
function checkDefinition(id,d){
 if(!plain(d)||d.id!==id||!ID.test(id)||!TRACKER_TYPES.includes(d.type))throw Error('Invalid tracker.');
 if(typeof d.label!=='string'||!d.label.trim()||d.label.length>40)throw Error('Give the tracker a name (up to 40 characters).');
 if(!Number.isFinite(d.order)||typeof d.createdAt!=='string')throw Error('Invalid tracker.');
 if(d.type==='choice'){const o=d.options;if(!plain(o)||Object.keys(o).length<2||Object.keys(o).length>8||Object.entries(o).some(([k,l])=>!ID.test(k)||typeof l!=='string'||!l.trim()||l.length>40))throw Error('Give a choice tracker 2–8 options.');
  if(new Set(Object.values(o).map(l=>l.trim().toLowerCase())).size!==Object.keys(o).length)throw Error('Each option needs a different name.');}
 else if(d.options!==undefined)throw Error('Only choice trackers have options.');
 if(d.unit!==undefined&&(typeof d.unit!=='string'||d.unit.length>12))throw Error('Keep the unit to 12 characters.');
 if(d.step!==undefined&&(typeof d.step!=='number'||!(d.step>0)||d.step>1000))throw Error('Invalid step.');
 checkGoal(d.goal);
 if(d.days!==undefined&&(!Array.isArray(d.days)||!d.days.length||d.days.some(n=>!Number.isInteger(n)||n<0||n>6)||new Set(d.days).size!==d.days.length))throw Error('Choose at least one day.');
 if(d.color!==undefined&&!COLORS.includes(d.color))throw Error('Invalid colour.');
 if(d.icon!==undefined&&(typeof d.icon!=='string'||!d.icon.trim()||[...d.icon].length>ICON_LIMIT))throw Error('Choose a shorter icon.');
 if(d.why!==undefined&&(typeof d.why!=='string'||d.why.length>WHY_LIMIT))throw Error(`Keep the reason to ${WHY_LIMIT} characters.`);
 if(d.view!==undefined&&!VIEWS.includes(d.view))throw Error('Invalid view.');
 if(d.archived!==undefined&&typeof d.archived!=='boolean')throw Error('Invalid tracker.');
 if(d.remind!==undefined&&(typeof d.remind!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.remind)))throw Error('Choose a reminder time.');
 if(d.reminderIds!==undefined&&(!Array.isArray(d.reminderIds)||d.reminderIds.length>7||d.reminderIds.some(x=>typeof x!=='string'||!x||x.length>200)))throw Error('Invalid tracker reminders.');
}
/** Throws on a malformed value. Entries for an unknown tracker are ignored (merge safety), wrong values are not. */
export function validateTrackers(value){
 if(value===undefined)return;
 if(!plain(value)||value.version!==1||!plain(value.definitions)||!plain(value.entries)||(value.views!==undefined&&!plain(value.views)))throw Error('Invalid trackers.');
 const defs=Object.entries(value.definitions);if(defs.length>LIMIT)throw Error(`Use up to ${LIMIT} trackers.`);
 for(const [id,d] of defs)checkDefinition(id,d);
 for(const [date,values] of Object.entries(value.entries)){
  if(!validEventDate(date)||!plain(values))throw Error('Invalid tracker date.');
  for(const [id,v] of Object.entries(values)){const def=value.definitions[id];if(def)checkValue(def,v);}
 }
 for(const [id,view] of Object.entries(value.views||{}))if(!ID.test(id)||!VIEWS.includes(view))throw Error('Invalid tracker view.');
 if(value.notes!==undefined){if(!plain(value.notes))throw Error('Invalid habit notes.');
  for(const [date,notes] of Object.entries(value.notes)){if(!validEventDate(date)||!plain(notes))throw Error('Invalid habit note date.');
   for(const [id,text] of Object.entries(notes))if(!ID.test(id)||typeof text!=='string'||text.length>NOTE_LIMIT)throw Error(`Keep a habit note to ${NOTE_LIMIT} characters.`);}}
 if(value.settings!==undefined){if(!plain(value.settings))throw Error('Invalid habit settings.');
  for(const [key,v] of Object.entries(value.settings)){const rule=HABIT_SETTINGS[key];if(rule&&(rule==='boolean'?typeof v!=='boolean':!rule.includes(v)))throw Error('Invalid habit setting.');}}
}
function write(doc,value){validateTrackers(value);return {...doc,web:{...doc.web,trackers:value}};}

const clean=(draft,type)=>{
 const out={label:String(draft.label||'').trim()};
 if(type==='choice'){const names=(Array.isArray(draft.options)?draft.options:Object.values(draft.options||{})).map(s=>String(s).trim()).filter(Boolean);
  out.options=Object.fromEntries(names.map((n,i)=>['option-'+i,n]));}
 if(type==='number'){if(draft.unit?.trim())out.unit=draft.unit.trim();if(draft.step)out.step=Number(draft.step);}
 if(draft.goal&&draft.goal.value!==''&&draft.goal.value!=null)out.goal={per:draft.goal.per||'day',comparison:draft.goal.comparison||'atLeast',value:Number(draft.goal.value)};
 if(Array.isArray(draft.days)&&draft.days.length&&draft.days.length<7)out.days=[...draft.days].sort((a,b)=>a-b);
 if(draft.color)out.color=draft.color;
 if(typeof draft.icon==='string'&&draft.icon.trim())out.icon=draft.icon.trim();
 if(typeof draft.why==='string'&&draft.why.trim())out.why=draft.why.trim();
 if(draft.view)out.view=draft.view;
 if(draft.remind)out.remind=draft.remind;
 return out;
};
/**
 * Keeps a tracker's check-in reminders in Calendar reminders (web.calendarEvents): one daily reminder, or one weekly
 * reminder per counting weekday. Archived trackers and trackers without a time have none. Reminder ids are kept on the
 * definition so edits replace them and never leave strays.
 */
export function syncTrackerReminders(doc,id,today=localDate(),uuid=()=>crypto.randomUUID()){
 const value=trackersData(doc),def=value.definitions[id];if(!def)return doc;
 let next=doc;for(const rid of def.reminderIds||[])if(calendarEvents(next).some(e=>e.id===rid))next=removeCalendarEvent(next,rid);
 const ids=[];
 if(def.remind&&!def.archived){
  const base={title:`Log ${def.label}`,kind:'other',time:def.remind,leadDays:0,notes:`Check in for ${def.label} in Calendar.`};
  const days=def.days&&def.days.length<7?def.days:null;
  if(!days){const rid=uuid();next=saveCalendarEvent(next,{...base,date:today,repeat:'daily'},()=>rid);ids.push(rid);}
  else for(const day of days){let date=today;for(let i=0;i<7&&new Date(date+'T12:00:00Z').getUTCDay()!==day;i++){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);date=d.toISOString().slice(0,10);}
   const rid=uuid();next=saveCalendarEvent(next,{...base,date,repeat:'weekly'},()=>rid);ids.push(rid);}
 }
 const t=trackersData(next),cur={...t.definitions[id]};if(ids.length)cur.reminderIds=ids;else delete cur.reminderIds;
 return write(next,{...t,definitions:{...t.definitions,[id]:cur}});
}
export function addTracker(doc,draft,id=crypto.randomUUID(),now=new Date().toISOString()){
 const value=trackersData(doc),type=draft.type;if(!TRACKER_TYPES.includes(type))throw Error('Choose a tracker type.');
 const fields=clean(draft,type);
 const taken=[...Object.values(value.definitions).filter(d=>!d.archived).map(d=>d.label),...Object.values(dailyTrackers(doc).definitions).map(d=>d.label)];
 if(taken.some(l=>l.toLowerCase()===fields.label.toLowerCase()))throw Error('A tracker with this name already exists.');
 if(Object.hasOwn(value.definitions,id))throw Error('Tracker already exists.');
 const order=Math.max(0,...Object.values(value.definitions).map(d=>d.order+1));
 const next=write(doc,{...value,definitions:{...value.definitions,[id]:{id,type,order,createdAt:now,...fields}}});
 return fields.remind?syncTrackerReminders(next,id):next;
}
/** Changes everything but the type. Choice options keep their keys by position, so past answers keep their label slot. */
export function updateTracker(doc,id,draft){
 const value=trackersData(doc),prior=value.definitions[id];if(!prior)throw Error('Tracker not found.');
 if(draft.type&&draft.type!==prior.type)throw Error("A tracker's type can't change. Create a new tracker instead.");
 const fields=clean({...draft},prior.type);
 if(prior.type==='choice'){const used=new Set(Object.values(value.entries).map(e=>e[id]).filter(Boolean));const missing=[...used].filter(k=>!Object.hasOwn(fields.options,k));
  if(missing.length)throw Error('Options with answers can be renamed but not removed.');}
 const others=Object.values(value.definitions).filter(d=>d.id!==id&&!d.archived).map(d=>d.label);
 if([...others,...Object.values(dailyTrackers(doc).definitions).map(d=>d.label)].some(l=>l.toLowerCase()===fields.label.toLowerCase()))throw Error('A tracker with this name already exists.');
 const next={id,type:prior.type,order:prior.order,createdAt:prior.createdAt,...fields};if(prior.archived)next.archived=true;if(prior.reminderIds)next.reminderIds=prior.reminderIds;
 const out=write(doc,{...value,definitions:{...value.definitions,[id]:next}});
 return prior.remind||next.remind||prior.reminderIds?syncTrackerReminders(out,id):out;
}
export function archiveTracker(doc,id,archived=true){
 const value=trackersData(doc),prior=value.definitions[id];if(!prior)throw Error('Tracker not found.');
 const next={...prior};if(archived)next.archived=true;else delete next.archived;
 const out=write(doc,{...value,definitions:{...value.definitions,[id]:next}});
 return prior.remind||prior.reminderIds?syncTrackerReminders(out,id):out;
}
export function setTrackerValue(doc,date,id,v){
 if(!validEventDate(date))throw Error('Invalid date.');
 const value=trackersData(doc),def=value.definitions[id];if(!def||def.archived)throw Error('Restore this tracker first.');checkValue(def,v);
 let next=write(doc,{...value,entries:{...value.entries,[date]:{...value.entries[date],[id]:v}}});
 // Logging a check-in ticks off that day's reminder, so it stops showing as due.
 if(v!==null)for(const rid of def.reminderIds||[]){const e=calendarEvents(next).find(x=>x.id===rid);if(e&&eventOnDate(e,date)&&!occurrenceComplete(e,date))next=completeCalendarEvent(next,rid,date);}
 return next;
}
/** Stats view for any tracker: custom ones keep it on their definition, daily trackers in views. */
export function setTrackerView(doc,id,view){
 if(!VIEWS.includes(view))throw Error('Invalid view.');
 const value=trackersData(doc),def=value.definitions[id];
 if(def){if(!viewsFor(def).includes(view))throw Error('Invalid view for this tracker.');return write(doc,{...value,definitions:{...value.definitions,[id]:{...def,view}}});}
 if(!dailyTrackers(doc).definitions[id])throw Error('Tracker not found.');
 if(!viewsFor({type:'choice'}).includes(view))throw Error('Invalid view for this tracker.');
 return write(doc,{...value,views:{...value.views,[id]:view}});
}

export const TEMPLATES=[
 {key:'gym',label:'Gym',type:'yesno',goal:{per:'week',comparison:'atLeast',value:3},hint:'3× a week'},
 {key:'sleep',label:'Sleep',type:'duration',goal:{per:'day',comparison:'atLeast',value:420},hint:'7h a night'},
 {key:'reading',label:'Reading',type:'duration',goal:{per:'day',comparison:'atLeast',value:20},hint:'20 min a day'},
 {key:'water',label:'Water',type:'number',unit:'glasses',step:1,goal:{per:'day',comparison:'atLeast',value:8},hint:'8 glasses a day'},
 {key:'meditation',label:'Meditation',type:'duration',goal:{per:'day',comparison:'atLeast',value:10},hint:'10 min a day'},
 {key:'medication',label:'Medication',type:'yesno',goal:{per:'day',comparison:'atLeast',value:1},hint:'Every day'},
 {key:'mood',label:'Mood',type:'choice',options:['Great','Okay','Low'],hint:'Great · Okay · Low'},
];

/** Views that suit a tracker, default first. */
export function viewsFor(t){
 if(t.type==='choice')return ['breakdown','heatmap','month'];
 if(t.type==='yesno')return ['heatmap','month','streak',...(t.goal?['ring']:[]),'bars'];
 return ['bars','trend','heatmap',...(t.goal?['ring','streak']:[])];
}
export const defaultView=t=>viewsFor(t)[0];
export const viewOf=t=>t.view&&viewsFor(t).includes(t.view)?t.view:defaultView(t);

/** One list for the UI: daily trackers (Choice, in web.dailyTrackers) and custom trackers. */
export function allTrackers(doc){
 const value=trackersData(doc),daily=dailyTrackers(doc);
 const fromDaily=Object.values(daily.definitions).map((d,i)=>({id:d.id,source:'daily',type:'choice',label:d.label,options:d.options,enabled:d.enabled,order:-1000+i,view:value.views[d.id]}));
 const custom=Object.values(value.definitions).map(d=>({...d,source:'custom',enabled:!d.archived}));
 return [...fromDaily,...custom].sort((a,b)=>a.order-b.order).map(t=>({...t,view:viewOf(t)}));
}
/** The value logged for a tracker on a date, or null. */
export function valueOn(doc,t,date){
 const v=t.source==='daily'?dailyTrackers(doc).entries[date]?.[t.id]:trackersData(doc).entries[date]?.[t.id];
 if(v===undefined||v===null)return null;
 if(t.type==='choice'&&!Object.hasOwn(t.options||{},v))return null;
 return v;
}
export const fmtMinutes=m=>{const h=Math.floor(m/60),r=m%60;return h?(r?`${h}h ${r}m`:`${h}h`):`${r}m`;};
/** Short text for a logged value ("✓", "6 glasses", "7h 20m", "Great"). */
export function fmtValue(t,v){
 if(v===null||v===undefined)return '';
 if(t.type==='yesno')return v?'Yes':'No';
 if(t.type==='choice')return t.options?.[v]||'';
 if(t.type==='duration')return fmtMinutes(v);
 return `${+v.toFixed(2)}${t.unit?' '+t.unit:''}`;
}
/** Goal amount in words ("3 a week", "7h a day", "8 glasses a day"). */
export function fmtGoal(t){
 if(!t.goal)return '';const g=t.goal,per={day:'a day',week:'a week',month:'a month'}[g.per],cmp=g.comparison==='atMost'?'at most ':'';
 const amount=t.type==='duration'?fmtMinutes(g.value):t.type==='yesno'?(g.per==='day'?'':`${g.value}×`):`${g.value}${t.unit?' '+t.unit:''}`;
 return (t.type==='yesno'&&g.per==='day')?'Every day':`${cmp}${amount} ${per}`;
}

// ── Habits screen (docs/HABITS.md): notes on a habit's day, its settings, and moving Dashboard habits. ──
/** The note written for one habit on one day, or ''. */
export const noteOn=(doc,id,date)=>trackersData(doc).notes?.[date]?.[id]||'';
/** Every note of one habit, newest first. */
export function notesFor(doc,id){
 return Object.entries(trackersData(doc).notes||{}).filter(([,n])=>n?.[id]).map(([date,n])=>({date,text:n[id]})).sort((a,b)=>b.date.localeCompare(a.date));
}
/** Writes or clears (empty text) a habit's note for a day. */
export function setTrackerNote(doc,date,id,text){
 if(!validEventDate(date))throw Error('Invalid date.');
 const value=trackersData(doc);if(!value.definitions[id]&&!dailyTrackers(doc).definitions[id])throw Error('Habit not found.');
 const body=String(text??'').trim();if(body.length>NOTE_LIMIT)throw Error(`Keep a habit note to ${NOTE_LIMIT} characters.`);
 const day={...value.notes[date]};if(body)day[id]=body;else delete day[id];
 const notes={...value.notes};if(Object.keys(day).length)notes[date]=day;else delete notes[date];
 return write(doc,{...value,notes});
}
export function habitSettings(doc){const s=trackersData(doc).settings||{};return {freeDays:s.freeDays!==false,dashboardHabits:s.dashboardHabits==='auto'?'auto':'ask',look:s.look==='tonal'?'tonal':'glass'};}
export function setHabitSettings(doc,patch){
 const value=trackersData(doc);return write(doc,{...value,settings:{...value.settings,...patch}});
}
/** Tracker id for a Dashboard habit. Fixed, so two devices moving the same habit make one tracker. */
export const dashboardHabitTrackerId=habitId=>('dash-'+String(habitId).replace(/[^a-zA-Z0-9-]/g,'-')).slice(0,80);
function freeLabel(doc,label,id){
 const taken=new Set([...Object.values(trackersData(doc).definitions).filter(d=>!d.archived&&d.id!==id).map(d=>d.label.toLowerCase()),...Object.values(dailyTrackers(doc).definitions).map(d=>d.label.toLowerCase())]);
 const base=label.trim().slice(0,40);if(!taken.has(base.toLowerCase()))return base;
 for(let n=2;n<100;n++){const next=`${base.slice(0,36)} (${n})`;if(!taken.has(next.toLowerCase()))return next;}
 throw Error('A tracker with this name already exists.');
}
/** A new Yes/No habit from a name (the Dashboard "Add a small habit" box). */
export function addYesNoHabit(doc,title,id=crypto.randomUUID(),now=new Date().toISOString()){
 const label=String(title||'').trim().slice(0,40);if(!label)throw Error('Give your habit a name.');
 return addTracker(doc,{type:'yesno',label:freeLabel(doc,label)},id,now);
}
/**
 * Moves Dashboard habits (web.dashboard.habits and checks) into Yes/No trackers with their history, then archives
 * them on the Dashboard so the history is never shown twice. Nothing is deleted: Restore on the Dashboard brings a
 * habit back. Safe to run again or on two devices: each habit maps to one fixed tracker id.
 */
export function moveDashboardHabits(doc,now=new Date().toISOString()){
 const dash=dashboardData(doc);if(!dash?.habits)return {doc,moved:0};
 let next=doc,moved=0;const value0=trackersData(doc);
 const active=Object.values(dash.habits).filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
 if(Object.keys(value0.definitions).length+active.filter(h=>!value0.definitions[dashboardHabitTrackerId(h.id)]).length>LIMIT)throw Error(`Use up to ${LIMIT} trackers.`);
 for(const h of active){
  const id=dashboardHabitTrackerId(h.id);
  if(!trackersData(next).definitions[id])next=addTracker(next,{type:'yesno',label:freeLabel(next,h.title)},id,now);
  const value=trackersData(next),entries={...value.entries};
  for(const [key,checked] of Object.entries(dash.checks||{})){
   const at=key.lastIndexOf(':');if(key.slice(0,at)!==h.id||!checked)continue;const date=key.slice(at+1);
   if(validEventDate(date)&&entries[date]?.[id]==null)entries[date]={...entries[date],[id]:true};
  }
  next=write(next,{...value,entries});moved++;
 }
 if(moved){const d=dashboardData(next);next={...next,web:{...next.web,dashboard:{...d,habits:Object.fromEntries(Object.entries(d.habits).map(([k,h])=>[k,active.some(a=>a.id===k)?{...h,archived:true}:h]))}}};}
 return {doc:next,moved};
}
