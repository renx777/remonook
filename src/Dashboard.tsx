import { DashboardFeeds, useFeedWidgets, type FeedDestination } from './DashboardFeeds';
import {DashboardWeek} from './DashboardWeek';
import {createTab,starters,moveToTab,findWidgets} from './dashboard-review.mjs';
import {KnowledgeWidget,type OpenDestination} from './DashboardKnowledge';
import {reviewStats,pendingReview} from './dashboard-knowledge.mjs';
import {bookScope} from './local-books';
import {useRememberedScroll} from './ViewMemory';
import {endTimer} from './focus-break.mjs';
import {ReadingWidget} from './ReadingWidget';
import {GoogleTasksWidget} from './GoogleTasksWidget';
import {QuotesWidget} from './QuotesWidget';
import {ActionMenu,ActionMenuItem} from './ActionMenu';
import {DashboardBoard,DashboardDragHandle} from './DashboardBoard';
import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import type {Layout} from 'react-grid-layout';
import {useDashboardWidth} from './useDashboardWidth';
import {Icon} from './icons';
import {LibraryDialog} from './StudyFolders';
import type {Node as NoteNode,Workspace} from './data';
import {accountLocalKey} from './data';
import {Capture,DailyPlan,SharedTrackers,WorkdaysSnapshot} from './DashboardDay';
import {dashboardDay} from './dashboard-day.mjs';
import type {User} from 'firebase/auth';
import {localDate} from './calendar-events.mjs';
import {createStudyContext,dueCards} from './study.mjs';
import {ALL_MCQS} from './mcq.mjs';
import {CountdownsWidget,InboxTriageWidget,LiveQueryWidget,MiniCalendarWidget} from './DashboardPhase5';
import {QUERY_PRESETS} from './dashboard-phase5.mjs';
import {dashboard as readDashboard,dashboardTabs,saveDashboardTab,moveDashboardTab,visibleWidgets,mobileWidgets as phoneWidgets,reorderMobileWidget,widgetCatalog,widgetVariant,WIDGET_LIMIT,dashboardCols,widgetLayout,packWidgets,changeDashboard,updateWidget,addWidget,saveDashboardLayout,shiftDay,habitStreak,toggleHabit,addHabit,timerDuration,timerRemaining,finishTimer} from './dashboard.mjs';
import './dashboard.css';
import {HabitsView} from './HabitsView';
import {useFeatures} from './FeatureSettings';
import {habitSettings,addYesNoHabit} from './trackers.mjs';
const HABITS_TAB='__habits';

type Box={x:number;y:number;w:number;h:number};
type Timer={mode:string;running:boolean;endsAt:number;remaining:number;duration:number;cycle:string;taskId?:string};
type Widget={tabId?:string;id:string;kind:string;title:string;order:number;removed:boolean;settings:Record<string,any>;layouts?:Record<string,Box>;timer?:Timer};
type Habit={id:string;title:string;order:number;archived:boolean};
type DashboardData={version:number;widgets:Record<string,Widget>;habits:Record<string,Habit>;checks:Record<string,boolean>;focusSessions:Record<string,{id:string;endedAt:number;minutes:number;taskId?:string}>};
type Change=(update:(doc:Workspace)=>Workspace)=>void;
type Props={onFeeds?:(kind:FeedDestination)=>void;doc:Workspace;disabled:boolean;onChange:Change;open:OpenDestination;canvas:boolean;user:Pick<User,'getIdToken'|'uid'>|null;weekStart:0|1;onAttach:(id:string,files:File[])=>void;onNote:(id:string)=>void;onStudy:()=>void;onCalendar:(date:string)=>void;onTask:(id:string)=>void;onRead?:(hash:string,unit?:number,id?:string,options?:{dailyOnly?:boolean})=>void;onLibrary?:()=>void};
const catalog=(kind:string)=>widgetCatalog.find(item=>item.kind===kind)!;
const clockStyles=[['digital','Digital'],['analog','Analog'],['split','Split']];
const pad=(n:number)=>String(n).padStart(2,'0');
const formatTime=(seconds:number)=>`${pad(Math.floor(seconds/60))}:${pad(seconds%60)}`;

// Align updates with clock boundaries and stop repainting hidden tabs.
function useNow(cadence=60000){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const tick=()=>{clearTimeout(timer);setNow(Date.now());if(document.visibilityState!=='hidden')timer=setTimeout(tick,Math.max(50,cadence-Date.now()%cadence));};tick();window.addEventListener('focus',tick);document.addEventListener('visibilitychange',tick);return()=>{clearTimeout(timer);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick);};},[cadence]);
 return now;
}

function ClockWidget({widget}:{widget:Widget}){
 const now=useNow(widget.settings.seconds?1000:60000);
 const settings=widget.settings,zone=settings.timezone==='local'?Intl.DateTimeFormat().resolvedOptions().timeZone:settings.timezone;
 const options=useMemo(()=>({timeZone:zone}),[zone]);
 const formatter=useMemo(()=>new Intl.DateTimeFormat('en-GB',{...options,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}),[options]);
 const dateFormatter=useMemo(()=>new Intl.DateTimeFormat(undefined,{...options,weekday:'long',month:'short',day:'numeric'}),[options]);
 const parts=formatter.formatToParts(now);
 const part=(key:string)=>Number(parts.find(item=>item.type===key)?.value||0),hours=part('hour'),minutes=part('minute'),seconds=part('second');
 const displayHour=settings.hour12?(hours%12||12):hours;
 const date=dateFormatter.format(now);
 return <div className={`dash-clock dash-clock-${settings.style}`}>
  <div className="dash-clock-zone"><span className="dash-live-dot"/> {zone.replaceAll('_',' ').split('/').at(-1)}</div>
  {settings.style==='analog'?<svg className="dash-clock-face" viewBox="0 0 160 160" role="img" aria-label={`${hours}:${pad(minutes)}`}>
   <circle cx="80" cy="80" r="70" className="dash-clock-dial"/>
   {Array.from({length:60},(_,i)=><line key={i} x1="80" y1={i%5===0?17:12} x2="80" y2="10" transform={`rotate(${i*6} 80 80)`} className={i%5===0?'dash-clock-major':'dash-clock-minor'}/>)}
   <line x1="80" y1="83" x2="80" y2="42" transform={`rotate(${hours*30+minutes/2} 80 80)`} className="dash-clock-hour"/>
   <line x1="80" y1="85" x2="80" y2="25" transform={`rotate(${minutes*6+seconds/10} 80 80)`} className="dash-clock-minute"/>
   {settings.seconds&&<line x1="80" y1="94" x2="80" y2="21" transform={`rotate(${seconds*6} 80 80)`} className="dash-clock-second"/>}<circle cx="80" cy="80" r="4" className="dash-clock-center"/>
  </svg>:<div className="dash-clock-time" aria-label={`${displayHour}:${pad(minutes)}${settings.seconds?':'+pad(seconds):''}`}>
   <span className="dash-clock-digits">{pad(displayHour)}</span><span className="dash-clock-colon">:</span><span className="dash-clock-digits">{pad(minutes)}</span>{settings.seconds&&settings.style==='digital'&&<small>{pad(seconds)}</small>}{settings.hour12&&<em>{hours<12?'AM':'PM'}</em>}
  </div>}
  {settings.timezone!=='local'&&<p className="dash-clock-date">{date}</p>}

 </div>;
}

function FocusWidget({widget,disabled,sessions,onUpdate,onFinish,tasks,onSelect}:{tasks:ReturnType<typeof dashboardDay>['rows'];onSelect:(id:string)=>void;widget:Widget;disabled:boolean;sessions:DashboardData['focusSessions'];onUpdate:(timer:Timer)=>void;onFinish:()=>void}){
 const now=useNow(widget.timer?.running?1000:60000);
 const mode=widget.timer?.mode||'focus',remaining=timerRemaining(widget,now),running=!!widget.timer?.running,duration=widget.timer?.duration||timerDuration(widget,mode),complete=remaining===0;
 const finish=useRef(onFinish);finish.current=onFinish;
 useEffect(()=>{if(!disabled&&running&&remaining===0)finish.current();},[running,remaining,disabled]);
 const changeMode=(next:string)=>{const duration=timerDuration(widget,next);onUpdate({mode:next,running:false,endsAt:0,remaining:duration,duration,cycle:crypto.randomUUID()});};
 const locked=running||remaining<duration&&!complete;
 const taskId=(locked?widget.timer?.taskId:widget.settings.taskId)||'';
 const choices=useMemo(()=>tasks.map(t=><option value={t.id} key={t.id}>{t.title}</option>),[tasks]);
 const linked=useMemo(()=>tasks.find(t=>t.id===taskId),[tasks,taskId]);
 const toggle=()=>{
  if(running){onUpdate({...widget.timer!,running:false,remaining,endsAt:0});return;}
  const seconds=remaining||timerDuration(widget,mode);
  onUpdate({...(mode==='focus'&&taskId&&(locked||linked)?{taskId}:{}),mode,running:true,endsAt:Date.now()+seconds*1000,remaining:seconds,duration:widget.timer?.duration||seconds,cycle:complete||!widget.timer?crypto.randomUUID():widget.timer.cycle});
 };
 const today=localDate(new Date(now)),todaySessions=useMemo(()=>Object.values(sessions).filter(session=>localDate(new Date(session.endedAt))===today),[sessions,today]),count=todaySessions.length;
 return <div className="dash-focus">
  <div className="dash-segments" aria-label="Focus timer mode">{[['focus','Focus'],['short','Short break'],['long','Long break']].map(([id,label])=><button key={id} aria-pressed={mode===id} disabled={disabled} onClick={()=>changeMode(id)}>{label}</button>)}</div>
  <div className={`dash-timer-ring ${running?'is-running':''}`} style={{'--timer-progress':`${Math.min(100,(1-remaining/duration)*100)}%`} as CSSProperties}>
   <span className="dash-timer-value" role="timer" aria-label={`${mode==='focus'?'Focus':'Break'} time remaining`}>{formatTime(remaining)}</span>
  </div>
  <div className="dash-timer-controls"><button className="dash-primary" disabled={disabled} onClick={toggle}><Icon name={running?'pause':'play'} size={15}/>{running?'Pause':complete?'Start again':'Start'}</button><button className="dash-quiet dash-timer-reset" disabled={disabled} aria-label="Reset focus timer" onClick={()=>changeMode(mode)}><Icon name="refresh" size={16}/></button></div>
  {mode==='focus'&&<select aria-label="Focus task" className="dash-focus-task" disabled={disabled||locked} value={taskId} onChange={e=>onSelect(e.target.value)}>
   <option value="">No linked task</option>
   {taskId&&!linked&&<option value={taskId}>Task completed or removed</option>}
   {choices}
  </select>}
  <p className="dash-focus-foot"  aria-live="polite">{complete?'Session complete. Choose a break or start again.':`${count} focus ${count===1?'session':'sessions'} today`}{linked&&' · '+todaySessions.filter(s=>s.taskId===taskId).reduce((m,s)=>m+s.minutes,0)+' min on task'}</p>
 </div>;
}

function HabitsWidget({value,today,disabled,onChange,expanded=false,mobile=false,widgetId,mode='ask'}:{mode?:'ask'|'auto';value:DashboardData;today:string;disabled:boolean;onChange:Change;expanded?:boolean;mobile?:boolean;widgetId?:string}){
 const [pending,setPending]=useState(''),[added,setAdded]=useState('');
 const [name,setName]=useState(''),[editing,setEditing]=useState<string|null>(null),[rename,setRename]=useState(''),[showAll,setShowAll]=useState(false),[day,setDay]=useState(today);
 useEffect(()=>setDay(today),[today]);
 const habits=Object.values(value.habits).filter(h=>!h.archived).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)),days=Array.from({length:7},(_,i)=>shiftDay(today,i-6)),selectedDay=mobile&&expanded?day:today;
 const completed=habits.filter(h=>value.checks[h.id+':'+selectedDay]).length;
 const edit=(habit:Habit)=>{setEditing(habit.id);setRename(habit.title);};
 const archive=(id:string)=>onChange(doc=>changeDashboard(doc,(d:DashboardData)=>({...d,habits:{...d.habits,[id]:{...d.habits[id],archived:true}}})));
 return <div className="dash-habits">
  <div className="dash-habit-summary"><div><strong>{completed}<span> / {habits.length}</span></strong><small>{selectedDay===today?'habits today':'habits completed'}</small></div>{mobile&&widgetId&&<button className="dash-text-button dash-habit-history-toggle" aria-pressed={expanded} disabled={disabled} onClick={()=>onChange(doc=>{const w=readDashboard(doc).widgets[widgetId];return updateWidget(doc,widgetId,{settings:{...w.settings,mobileExpanded:!expanded}});})}>{expanded?'Hide week':'Week history'}</button>}</div>
  {mobile&&expanded&&<div className="dash-habit-days" role="group" aria-label="Habit history day">{days.map(date=><button key={date} aria-pressed={date===selectedDay} aria-label={`View habits on ${date}`} onClick={()=>setDay(date)}><small>{date===today?'Today':new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short'})}</small><span>{Number(date.slice(-2))}</span></button>)}</div>}
  {mobile?<><div className="dash-habit-today">{habits.slice(0,expanded||showAll?32:4).map(h=><div className="dash-habit-today-row" key={h.id}><button className="dash-habit-name" disabled={disabled} onClick={()=>edit(h)}>{h.title}<small>{habitStreak(value,h.id,today)>0?`${habitStreak(value,h.id,today)} day streak`:'A fresh start'}</small></button><button className={`dash-habit-check ${value.checks[h.id+':'+selectedDay]?'is-checked':''}`} aria-label={`${h.title} on ${selectedDay}`} aria-pressed={!!value.checks[h.id+':'+selectedDay]} disabled={disabled} onClick={()=>onChange(doc=>toggleHabit(doc,h.id,selectedDay))}>{value.checks[h.id+':'+selectedDay]?<Icon name="check" size={14}/>:null}</button></div>)}</div>{!expanded&&habits.length>4&&<button className="dash-expand" aria-expanded={showAll} onClick={()=>setShowAll(!showAll)}>{showAll?'Show fewer habits':`Show all ${habits.length} habits`}</button>}</>:<div className="dash-habit-table-scroll"><div className="dash-habit-table" role="group" aria-label="Weekly habits">
   <div className="dash-habit-table-head"><span>Last 7 days</span>{days.map(date=><span key={date} className={date===today?'is-today':''}><small>{new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'narrow'})}</small>{Number(date.slice(-2))}</span>)}<span/></div>
   {habits.map(habit=><div className="dash-habit-row" key={habit.id}>
    <button className="dash-habit-name" disabled={disabled} title="Edit habit" onClick={()=>edit(habit)}><span>{habit.title}</span><small>{habitStreak(value,habit.id,today)>0?`${habitStreak(value,habit.id,today)} day streak`:'A fresh start'}</small></button>
    {days.map(date=><button key={date} className={`dash-habit-check ${value.checks[habit.id+':'+date]?'is-checked':''}`} aria-label={`${habit.title} on ${date}`} aria-pressed={!!value.checks[habit.id+':'+date]} disabled={disabled} onClick={()=>onChange(doc=>toggleHabit(doc,habit.id,date))}>{value.checks[habit.id+':'+date]?<Icon name="check" size={14}/>:<span/>}</button>)}
    <button className="dash-habit-remove" disabled={disabled} aria-label={`Archive ${habit.title}`} title="Archive habit" onClick={()=>archive(habit.id)}><Icon name="close" size={12}/></button>
   </div>)}
  </div></div>}
  {!habits.length&&<p className="dash-empty-inline">Start with one small habit you want to make time for.</p>}
  {pending&&<div className="dash-habit-choice" role="group" aria-label={`Add ${pending}`}><span>Add “{pending}” as</span><button className="dash-primary" disabled={disabled} onClick={()=>{onChange(doc=>addYesNoHabit(doc,pending));setAdded(`${pending} is in Habits, with its grid, streak and notes.`);setPending('');}}>A habit with a grid and notes</button><button className="dash-text-button" disabled={disabled} onClick={()=>{onChange(doc=>addHabit(doc,pending));setPending('');}}>A simple check here</button><button className="dash-quiet" aria-label="Cancel adding habit" onClick={()=>setPending('')}><Icon name="close" size={12}/></button></div>}
  {added&&<p className="dash-habit-added" role="status">{added}</p>}
  <form className="dash-habit-add" onSubmit={event=>{event.preventDefault();if(!name.trim()||disabled)return;setAdded('');if(mode==='auto'){onChange(doc=>addYesNoHabit(doc,name));setAdded(`${name.trim()} is in Habits, with its grid, streak and notes.`);}else setPending(name.trim());setName('');}}><Icon name="plus" size={15}/><input aria-label="New habit" maxLength={80} disabled={disabled||habits.length>=32} placeholder="Add a small habit…" value={name} onChange={e=>setName(e.target.value)}/><button className="dash-text-button" disabled={disabled||!name.trim()||habits.length>=32}>Add</button></form>
  {Object.values(value.habits).some(h=>h.archived)&&<details className="dash-archived-habits"><summary>Archived habits ({Object.values(value.habits).filter(h=>h.archived).length})</summary>{Object.values(value.habits).filter(h=>h.archived).map(h=><div key={h.id}><span>{h.title}</span><button className="dash-text-button" disabled={disabled||habits.length>=32} onClick={()=>onChange(doc=>changeDashboard(doc,(d:DashboardData)=>({...d,habits:{...d.habits,[h.id]:{...d.habits[h.id],archived:false}}})))}>Restore</button></div>)}</details>}
  {editing&&<LibraryDialog title="Edit habit" onClose={()=>setEditing(null)}><form className="dash-settings-form" onSubmit={event=>{event.preventDefault();if(disabled||!rename.trim())return;onChange(doc=>changeDashboard(doc,(d:DashboardData)=>({...d,habits:{...d.habits,[editing]:{...d.habits[editing],title:rename.trim()}}})));setEditing(null);}}><label>Habit name<input autoFocus maxLength={80} value={rename} onChange={e=>setRename(e.target.value)}/></label><footer><button type="button" className="dash-archive-action" disabled={disabled} onClick={()=>{archive(editing);setEditing(null);}}>Archive habit</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button><button className="dash-primary" disabled={disabled||!rename.trim()}>Save habit</button></footer></form></LibraryDialog>}
 </div>;
}

function StudyWidget({doc,now,onStudy,open,disabled,expanded=false}:{doc:Workspace;now:number;onStudy:()=>void;open:OpenDestination;disabled:boolean;expanded?:boolean}){
 const today=localDate(new Date(now));
 const {flashcards,mcqs,session}=useMemo(()=>{
  const context=createStudyContext(doc,now);
  return {flashcards:dueCards(doc,null,now,context).length,mcqs:dueCards(doc,ALL_MCQS,now,context).length,session:pendingReview(doc)};
 },[doc,now]);
 const {week,counts,minutes,streak}=useMemo(()=>reviewStats(doc.tables.review_logs,today,flashcards+mcqs),[doc.tables.review_logs,today,flashcards,mcqs]);
 const max=Math.max(1,...counts);
 return <div className="dash-study dk-study">
  <div className="dash-study-numbers"><div><strong>{flashcards}</strong><span>flashcards due</span></div><div><strong>{mcqs}</strong><span>MCQs due</span></div></div>
  <small>{counts[6]} reviewed today{streak>0?' · '+streak+' day streak':''}{minutes?' · ~'+minutes+' min left':''}</small>
  {expanded&&<div className="dash-study-week" aria-label="Reviews over the last seven days">{week.map((day,i)=><div key={day} title={day+': '+counts[i]+' reviews'}><span style={{height:Math.max(3,counts[i]/max*28)}}/><small>{new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'narrow'})}</small></div>)}</div>}
  <div className="dk-actions">
   {session?<button disabled={disabled} onClick={()=>open('resume','')}>Resume review</button>:<>
    {!!flashcards&&<button disabled={disabled} onClick={()=>open('cards','')}>Review cards</button>}
    {!!mcqs&&<button disabled={disabled} onClick={()=>open('mcqs','')}>Review MCQs</button>}
   </>}
   <button onClick={onStudy}>Study Desk →</button>
  </div>
 </div>;
}

function WidgetSettings({widget,disabled,onSave,onClose}:{widget:Widget;disabled:boolean;onSave:(title:string|null,settings:Widget['settings'])=>void;onClose:()=>void}){
 const [title,setTitle]=useState(widget.title),[settings,setSettings]=useState({...widget.settings}),[initial]=useState(()=>({title:widget.title,settings:{...widget.settings}}));
 const zones=useMemo(()=>{try{return ['local','UTC','Asia/Kolkata',widget.settings.timezone,...(Intl as any).supportedValuesOf('timeZone')].filter((zone,i,all)=>all.indexOf(zone)===i);}catch{return ['local','UTC','America/New_York','America/Los_Angeles','Europe/London','Europe/Paris','Asia/Kolkata','Asia/Tokyo','Australia/Sydney'];}},[]);
 return <LibraryDialog title={`Customize ${widget.title}`} onClose={onClose}><form className="dash-settings-form" onSubmit={event=>{event.preventDefault();if(!title.trim()||disabled)return;onSave(title.trim()!==initial.title?title.trim():null,Object.fromEntries(Object.entries(settings).filter(([key,value])=>value!==initial.settings[key])));onClose();}}>
  <label>Widget name<input autoFocus aria-label="Widget name" maxLength={80} disabled={disabled} value={title} onChange={e=>setTitle(e.target.value)}/></label>
  {widget.kind==='clock'&&<><label>Clock style<select aria-label="Clock appearance" value={settings.style} onChange={e=>setSettings({...settings,style:e.target.value})}>{clockStyles.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Time zone<select aria-label="Clock time zone" value={settings.timezone} onChange={e=>setSettings({...settings,timezone:e.target.value})}>{zones.map(zone=><option key={zone} value={zone}>{zone==='local'?'Device time zone':zone.replaceAll('_',' ')}</option>)}</select></label><label className="dash-setting-check"><input type="checkbox" checked={settings.hour12} onChange={e=>setSettings({...settings,hour12:e.target.checked})}/>12-hour time</label><label className="dash-setting-check"><input type="checkbox" checked={settings.seconds} onChange={e=>setSettings({...settings,seconds:e.target.checked})}/>Show seconds</label></>}
  {widget.kind==='focus'&&<><p>Set a rhythm that works for you. Changing durations resets this timer.</p>{[['focus','Focus',120],['short','Short break',60],['long','Long break',60]].map(([id,label,max])=><label key={id}>{label} · minutes<input type="number" aria-label={`${label} minutes`} min={1} max={max} required value={settings[id]} onChange={e=>setSettings({...settings,[id]:Number(e.target.value)})}/></label>)}<label className="dash-setting-check"><input type="checkbox" checked={settings.breakSkip!==false} onChange={e=>setSettings({...settings,breakSkip:e.target.checked})}/>Allow ending a break early</label><p>Breaks start when a focus session ends and cover RemoNook until they are over.</p></>}
       {widget.kind==='quotes'&&<><label>Quote source<select aria-label="Quote source" value={settings.source} onChange={e=>setSettings({...settings,source:e.target.value})}><option value="all">Library &amp; my notes</option><option value="notes">My tagged notes</option><option value="library">Quote library</option></select></label><p>Tag a bullet <code>#quote</code> to add it. For an attribution, add a new line in the same bullet beginning with an em dash: <code>— Author</code>.</p></>}
       {widget.kind==='reading'&&<><label className="dash-setting-check"><input type="checkbox" checked={!!settings.onePagePerDay} onChange={e=>setSettings({...settings,onePagePerDay:e.target.checked})}/>One page a day</label><label className="dash-setting-check"><input type="checkbox" disabled={!settings.onePagePerDay} checked={settings.autoSkipFrontMatter!==false} onChange={e=>setSettings({...settings,autoSkipFrontMatter:e.target.checked})}/>Auto-skip foreword, intro &amp; contents (PDF)</label><p>Opens today’s single page with all highlighting, text colour, notes, zoom and screenshot tools. The full book remains available in Bookshelf.</p></>}
       {widget.settings.variant==='query'&&<><label>Query expression<input aria-label="Live query expression" maxLength={500} placeholder="is:todo, #project, date:today…" value={settings.query||''} onChange={e=>setSettings({...settings,query:e.target.value})}/></label><div className="dp5-presets">{QUERY_PRESETS.slice(0,5).map(p=><button key={p.query} type="button" onClick={()=>setSettings({...settings,query:p.query})}>{p.label}</button>)}</div><label>Max results<select aria-label="Max query results" value={settings.queryLimit||10} onChange={e=>setSettings({...settings,queryLimit:Number(e.target.value)})}>{[5,10,20,40].map(n=><option key={n} value={n}>{n} items</option>)}</select></label><p>Uses the same syntax as <code>#query</code> blocks and global search.</p></>}
  <footer><button type="button" onClick={onClose}>Cancel</button><button className="dash-primary" disabled={disabled||!title.trim()}>Save changes</button></footer>
 </form></LibraryDialog>;
}

// Decorative samples only. Opening the picker never starts timers or loads account data.
function WidgetPreview({kind}:{kind:Widget['kind']}){
 const preview=()=>{
  switch(kind){
   case 'countdowns': return <><b>14d</b><span className="dash-sample-lines"/></>;
   case 'inbox': return <><Icon name="inbox" size={17}/><span className="dash-sample-lines"/></>;
   case 'query': return <><Icon name="hash" size={16}/><span className="dash-sample-lines"/></>;
   case 'month': return Array.from({length:21},(_,i)=><i key={i} className={[2,5,9,13,18].includes(i)?'on':''}/>);
   case 'continue': case 'shortcuts': case 'pins': case 'rediscover': case 'anniversary':
    return <><Icon name={catalog(kind).icon} size={18}/><span className="dash-sample-lines"/></>;
   case 'clock': return <b>09:41</b>;
   case 'focus': return <><Icon name="play" size={16}/><b>25:00</b></>;
   case 'habits': return Array.from({length:7},(_,i)=><i key={i} className={[0,1,3,4].includes(i)?'checked':''}/>);
   case 'weekly': case 'study': return [8,17,12,24,18,30,23].map((height,i)=><i key={i} style={{height}}/>);
   case 'quotes': return <><b>“</b><span className="dash-sample-lines"/><b>”</b></>;
   case 'reading': return <><i/><span className="dash-sample-lines"/></>;
   case 'capture': return <><span className="dash-sample-lines"/><Icon name="forward" size={16}/></>;
   case 'googleTasks': return <><Icon name="check" size={16}/><span className="dash-sample-lines"/></>;
   case 'workdays': return <><Icon name="calendar" size={17}/> Office · Home</>;
   case 'agenda': return <><small>10:30</small><span className="dash-sample-lines"/></>;
  }
 };
 return <span className="dash-preview" aria-hidden="true">{preview()}</span>;
}

export function Dashboard({onFeeds,doc,disabled,open,canvas,onChange,user,onAttach,weekStart,onNote,onStudy,onCalendar,onTask,onRead=()=>{},onLibrary=()=>{}}:Props){
 const features=useFeatures(),showHabitsTab=features.habitsTab!==false;
 const value=readDashboard(doc) as DashboardData,tabs=dashboardTabs(value),barTabs=showHabitsTab?[...tabs,{id:HABITS_TAB,title:'Habits',order:999,removed:false}]:tabs,[selectedTab,setSelectedTab]=useState(()=>{try{return localStorage.getItem(accountLocalKey('dashboard-tab'))||'today';}catch{return 'today';}}),activeTab=showHabitsTab&&selectedTab===HABITS_TAB?HABITS_TAB:tabs.some(t=>t.id===selectedTab)?selectedTab:tabs[0]?.id||'today',widgets=visibleWidgets(value,activeTab) as Widget[],now=useNow(),today=localDate(new Date(now));
 const day=useMemo(()=>dashboardDay(doc,today),[doc,today]);
 const dueToday=day.due;
 const core={doc,today,disabled,onCalendar,onChange};
 const pageScroll=useRememberedScroll('dashboard:'+activeTab);
 const [starter,setStarter]=useState('Blank');
 const [query,setQuery]=useState('');
 const [moving,setMoving]=useState('');
 const results=findWidgets(query);
 const feedWidgets=useFeedWidgets(activeTab,!!onFeeds,query);
 const [tabEditor,setTabEditor]=useState<string|null>(null),[tabTitle,setTabTitle]=useState(''),[removedTab,setRemovedTab]=useState<string|null>(null);
 const selectTab=(id:string)=>{setSelectedTab(id);setEditing(false);setMenu(null);try{localStorage.setItem(accountLocalKey('dashboard-tab'),id);}catch{}};
 const [editing,setEditing]=useState(false),[library,setLibrary]=useState(false),[settingsId,setSettingsId]=useState<string|null>(null),[menu,setMenu]=useState<string|null>(null),[removed,setRemoved]=useState<string|null>(null),[announcement,setAnnouncement]=useState(''),[error,setError]=useState('');
 const {width,containerRef,mounted}=useDashboardWidth();
 const bp=width>=1000?'lg':width>=650?'md':'sm',mobile=bp==='sm',mobileWidgets=phoneWidgets(value,activeTab) as Widget[],displayWidgets=mobile?mobileWidgets:widgets,layout=useMemo(()=>widgetLayout(widgets,bp),[value.widgets,bp,activeTab]) as Layout;
 useEffect(()=>{const open=()=>{const id=(window as any).remoWidgetFocus;const target=value.widgets[id];if(target&&!target.removed){selectTab(target.tabId||'today');delete (window as any).remoWidgetFocus;}};open();window.addEventListener('remo-widget-focus',open);return()=>window.removeEventListener('remo-widget-focus',open);},[value.widgets]);
 const settingsWidget=settingsId?value.widgets[settingsId]:null;
 const change:Change=update=>{if(disabled)return;try{onChange(update);setError('');}catch(e){setError((e as Error).message);}};
 const saveLayout=(next:Layout)=>{change(doc=>saveDashboardLayout(doc,bp,next));setAnnouncement('Dashboard layout updated.');};
 const moveMobile=(id:string,to:number)=>{const target=mobileWidgets[Math.max(0,Math.min(to,mobileWidgets.length-1))];if(!target||target.id===id)return;change(doc=>reorderMobileWidget(doc,id,target.id,activeTab));setAnnouncement('Widget moved.');};
 const rearrange=(widget:Widget,direction:number)=>{if(mobile){moveMobile(widget.id,mobileWidgets.findIndex(w=>w.id===widget.id)+direction);setMenu(null);return;}
  const ids=[...layout].sort((a,b)=>a.y-b.y||a.x-b.x).map(item=>item.i),at=ids.indexOf(widget.id),next=Math.max(0,Math.min(ids.length-1,at+direction));
  if(at===next)return;ids.splice(at,1);ids.splice(next,0,widget.id);
  const ordered=ids.map(id=>value.widgets[id]);saveLayout(packWidgets(ordered,bp,Object.fromEntries(layout.map(item=>[item.i,{w:item.w,h:item.h}]))));setMenu(null);
 };
 const resize=(widget:Widget,size:string)=>{if(mobile){change(doc=>{const w=readDashboard(doc).widgets[widget.id];return updateWidget(doc,widget.id,{settings:{...w.settings,mobileExpanded:size==='large'}})});setMenu(null);return;}
  const item=layout.find(item=>item.i===widget.id)!;const w=bp==='md'?(size==='large'?8:4):(size==='small'?4:size==='medium'?6:12),h=size==='small'?4:size==='large'?7:5;
  const ordered=[...layout].sort((a,b)=>a.y-b.y||a.x-b.x).map(item=>value.widgets[item.i]);
  saveLayout(packWidgets(ordered,bp,Object.fromEntries(layout.map(current=>[current.i,current.i===item.i?{w,h}:{w:current.w,h:current.h}]))));setMenu(null);
 };
 return <section ref={pageScroll} className={`dashboard ${editing?'is-editing':''}`} aria-label="Dashboard">
  <div className="dash-page-heading"><div><span className="rn-label dash-date">{new Date(now).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</span><h1 className="rn-display">{(h=>h<12?'Good morning':h<18?'Good afternoon':'Good evening')(new Date(now).getHours())}</h1>{dueToday>0&&<small className="dash-summary">{dueToday} {dueToday===1?'task':'tasks'} due today</small>}</div><div className="dash-page-actions"><button className={`dash-quiet ${editing?'is-active':''}`} aria-pressed={editing} disabled={disabled} onClick={()=>{setEditing(!editing);setMenu(null);}}>{editing?'Done editing':'Edit'}</button><button className="dash-quiet dash-add-widget" title="Add widget" disabled={disabled||(widgets.length>=WIDGET_LIMIT&&!onFeeds)} onClick={()=>{setQuery('');setLibrary(true)}}><Icon name="plus" size={18}/><span>Add widget</span></button></div></div>

  <div className="dashboard-tabs-bar"><div className="dashboard-tabs" role="tablist" aria-label="Dashboard tabs">{barTabs.map(t=><button key={t.id} role="tab" id={'dashboard-tab-'+t.id} aria-controls="dashboard-panel" aria-selected={activeTab===t.id} tabIndex={activeTab===t.id?0:-1} onClick={()=>selectTab(t.id)} onKeyDown={event=>{const at=barTabs.findIndex(tab=>tab.id===activeTab);if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();const next=barTabs[(at+(event.key==='ArrowRight'?1:-1)+barTabs.length)%barTabs.length];selectTab(next.id);event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[barTabs.indexOf(next)]?.focus();}}}>{t.title}</button>)}</div>{editing&&activeTab!==HABITS_TAB&&<><button className="dash-quiet" aria-label="Rename or manage dashboard tab" disabled={disabled} onClick={()=>{setTabEditor(activeTab);setTabTitle(tabs.find(t=>t.id===activeTab)?.title||'');}}>Edit tab</button></>}<button className="dash-quiet" aria-label="Add dashboard tab" title="Add tab" disabled={disabled||tabs.length>=8} onClick={()=>{setStarter('Blank');setTabEditor('new');setTabTitle('');}}><Icon name="plus" size={14}/> Tab</button></div>
  {removedTab&&<div className="dash-undo" role="status">Tab removed.<button onClick={()=>{change(doc=>saveDashboardTab(doc,removedTab,{removed:false}));selectTab(removedTab);setRemovedTab(null);}}>Undo</button><button aria-label="Dismiss tab removal" onClick={()=>setRemovedTab(null)}><Icon name="close" size={16}/></button></div>}
  {tabEditor&&<LibraryDialog title={tabEditor==='new'?'A new space':'Your dashboard tab'} onClose={()=>setTabEditor(null)}><form className="dash-settings-form" onSubmit={event=>{event.preventDefault();if(!tabTitle.trim())return;const id=tabEditor==='new'?crypto.randomUUID():tabEditor;change(doc=>tabEditor==='new'?createTab(doc,id,tabTitle.trim(),starter):saveDashboardTab(doc,id,{title:tabTitle.trim()}));selectTab(id);setTabEditor(null);}}><label>Tab name<input autoFocus aria-label="Dashboard tab name" value={tabTitle} maxLength={40} required onChange={event=>setTabTitle(event.target.value)}/></label>
   {tabEditor==='new'&&<fieldset className="dash-starters"><legend>Start with</legend>
    {starters.map(({name,kinds})=><label key={name}>
     <input type="radio" name="starter" checked={starter===name} onChange={()=>{
      if(!tabTitle.trim()||starter===tabTitle)setTabTitle(name==='Blank'?'':name);
      setStarter(name);
     }}/>
     <span>{name}<small>{kinds.map(k=>catalog(k).title).join(' · ')||'Choose widgets yourself'}</small></span>
    </label>)}
   </fieldset>}
   {tabEditor!=='new'&&tabs.length>1&&<div className="dash-tab-order"><button type="button" disabled={disabled||tabs[0]?.id===tabEditor} onClick={()=>change(doc=>moveDashboardTab(doc,tabEditor,-1))}>Move earlier</button><button type="button" disabled={disabled||tabs.at(-1)?.id===tabEditor} onClick={()=>change(doc=>moveDashboardTab(doc,tabEditor,1))}>Move later</button></div>}{tabEditor!=='new'&&tabs.length>1&&<button type="button" disabled={disabled} onClick={()=>{change(doc=>saveDashboardTab(doc,tabEditor,{removed:true}));setRemovedTab(tabEditor);selectTab(tabs.find(t=>t.id!==tabEditor)!.id);setTabEditor(null);}}>Remove tab</button>}<footer><button type="button" onClick={()=>setTabEditor(null)}>Cancel</button><button className="dash-primary" disabled={disabled||!tabTitle.trim()}>Save tab</button></footer></form></LibraryDialog>}
  {editing&&<div className="dash-edit-help"><Icon name="grip" size={16}/><span>Drag a grip to reorder. Use the menu for size and keyboard controls.</span>{!mobile&&<button className="dash-text-button" disabled={disabled} onClick={()=>{saveLayout(packWidgets(widgets,bp));setAnnouncement('Widgets arranged neatly.');}}>Tidy layout</button>}</div>}
  {error&&<p role="alert" className="dash-error">{error}</p>}
  {removed&&<div className="dash-undo" role="status">Widget removed.<button className="dash-text-button" disabled={disabled} onClick={()=>{change(doc=>updateWidget(doc,removed,{removed:false}));setRemoved(null);}}>Undo</button><button className="dash-quiet" aria-label="Dismiss widget removal" onClick={()=>setRemoved(null)}><Icon name="close" size={13}/></button></div>}
  {onFeeds && activeTab!==HABITS_TAB && feedWidgets.visible.length>0 && <DashboardFeeds library={doc.web.feedLibrary??{}} today={today} open={onFeeds} visible={feedWidgets.visible} remove={kind=>{if(!feedWidgets.toggle(kind,false))setError('Cannot update local widget preferences.')}}/>}
  <div ref={containerRef} className="dash-grid-container" role="tabpanel" id="dashboard-panel" aria-labelledby={'dashboard-tab-'+activeTab}>
   {activeTab===HABITS_TAB?<HabitsView embedded doc={doc} disabled={disabled} weekStart={weekStart} onChange={change}/>:!widgets.length&&feedWidgets.visible.length?null:!widgets.length?<div className="dash-empty-board"><span><Icon name="dashboard" size={32}/></span><h2>Empty tab</h2><p>Choose what to show here.</p><button className="dash-primary" disabled={disabled} onClick={()=>{setQuery('');setLibrary(true)}}><Icon name="plus" size={16}/>Choose your first widget</button></div>:width>0&&(mounted||typeof ResizeObserver==='undefined')&&<DashboardBoard mobile={mobile} editing={editing&&!disabled} items={mobileWidgets.map(w=>w.id)} labels={Object.fromEntries(widgets.map(w=>[w.id,w.title]))} onReorder={(id,target)=>{change(doc=>reorderMobileWidget(doc,id,target,activeTab));setAnnouncement('Widget moved.');}} width={Math.max(width,1)} layout={layout} gridConfig={{cols:dashboardCols[bp],rowHeight:32,margin:[12,12],containerPadding:[0,0]}} dragConfig={{enabled:editing&&!disabled,handle:'.dash-widget-drag',bounded:true,threshold:6}} resizeConfig={{enabled:editing&&!disabled,handles:['se']}} onDragStop={(next:Layout)=>saveLayout(next)} onResizeStop={(next:Layout)=>saveLayout(next)}>
    {displayWidgets.map(widget=><div key={widget.id} className={`dash-grid-item ${mobile&&widget.settings.mobileExpanded?'is-expanded':''}`} data-widget-id={widget.id} data-widget-kind={widget.kind}>
     <article className={`dash-widget dash-widget-${widgetVariant(widget)}`} aria-label={`${widget.title} widget`}>
      <header className="dash-widget-header"><div>{editing&&<DashboardDragHandle title={widget.title} disabled={disabled}/>}<Icon name={catalog(widgetVariant(widget)).icon} size={16}/><h2>{widget.title}</h2></div><div className="dash-widget-options"><ActionMenu open={menu===widget.id} onOpenChange={open=>setMenu(open?widget.id:null)} trigger={<button className="dash-widget-more" aria-label={`Options for ${widget.title}`}><Icon name="more" size={18}/></button>}>
       <div className="dash-widget-menu" role="menu" aria-label={`${widget.title} options`}><ActionMenuItem role="menuitem" disabled={disabled} onClick={()=>{setSettingsId(widget.id);setMenu(null);}}><Icon name="sliders" size={14}/>Customize</ActionMenuItem>
       {tabs.length>1&&<ActionMenuItem role="menuitem" disabled={disabled} onClick={()=>{setMenu(null);setMoving(widget.id);}}><Icon name="forward" size={14}/>Move to tab…</ActionMenuItem>}<div className="dash-menu-divider"/><ActionMenuItem role="menuitem" disabled={disabled||(mobile?mobileWidgets[0]?.id===widget.id:layout.length<2)} onClick={()=>rearrange(widget,-1)}><Icon name="up" size={14}/>Move earlier</ActionMenuItem><ActionMenuItem role="menuitem" disabled={disabled||(mobile?mobileWidgets.at(-1)?.id===widget.id:layout.length<2)} onClick={()=>rearrange(widget,1)}><Icon name="down" size={14}/>Move later</ActionMenuItem>{(!mobile||['habits','study'].includes(widget.kind))&&<span className="dash-menu-label">Widget size</span>}<div className="dash-size-buttons">{(mobile?(['habits','study'].includes(widget.kind)?['small','large']:[]):['small','medium','large']).map(size=><ActionMenuItem key={size} role="menuitem" disabled={disabled} onClick={()=>resize(widget,size)}>{mobile?(size==='small'?'Compact':'Expanded'):size}</ActionMenuItem>)}</div><div className="dash-menu-divider"/><ActionMenuItem className="dash-remove-widget" role="menuitem" disabled={disabled} onClick={()=>{change(doc=>updateWidget(doc,widget.id,{removed:true}));setRemoved(widget.id);setMenu(null);}}><Icon name="trash" size={14}/>Remove widget</ActionMenuItem></div></ActionMenu>
      </div></header>
      <div className="dash-widget-body">
       {widget.kind==='clock'&&<ClockWidget widget={widget}/>}
       {widget.kind==='focus'&&<FocusWidget tasks={day.rows} onSelect={taskId=>change(d=>updateWidget(d,widget.id,{settings:{...readDashboard(d).widgets[widget.id].settings,taskId}}))} widget={widget} disabled={disabled} sessions={value.focusSessions} onUpdate={timer=>change(doc=>updateWidget(doc,widget.id,{timer}))} onFinish={()=>change(doc=>endTimer(doc,widget.id))}/>}
       {widget.kind==='habits'&&<><SharedTrackers {...core} weekStart={weekStart}/><HabitsWidget mode={habitSettings(doc).dashboardHabits as 'ask'|'auto'} widgetId={widget.id} mobile={mobile} expanded={!mobile||!!widget.settings.mobileExpanded} value={value} today={today} disabled={disabled} onChange={change}/></>}
       {widget.kind==='capture'&&<Capture {...core} id={widget.id} user={user} onAttach={onAttach} onNote={onNote}/>}
       {widget.kind==='agenda'&& (
         widget.settings.variant==='countdowns'?<CountdownsWidget doc={doc} today={today} disabled={disabled} change={change} onCalendar={onCalendar}/>:
         widget.settings.variant==='inbox'?<InboxTriageWidget doc={doc} today={today} disabled={disabled} change={change} onNote={onNote}/>:
         widget.settings.variant==='query'?<LiveQueryWidget doc={doc} disabled={disabled} query={widget.settings.query||''} limit={widget.settings.queryLimit||10} onSaveQuery={query=>change(d=>{const cur=readDashboard(d).widgets[widget.id];return updateWidget(d,widget.id,{settings:{...cur.settings,query}});})} onNote={onNote} onTask={onTask}/>:
         widget.settings.variant==='month'?<MiniCalendarWidget doc={doc} today={today} weekStart={weekStart} onCalendar={onCalendar} onNote={onNote}/>:
         widget.settings.weekly?<DashboardWeek id={widget.id} doc={doc} today={today} weekStart={weekStart} onCalendar={onCalendar}/>:
         widget.settings.knowledge?<KnowledgeWidget kind={widget.settings.knowledge} doc={doc} today={today} disabled={disabled} canvas={canvas} open={open} change={change}/>:
         widget.settings.workdays?<WorkdaysSnapshot {...core}/>:
         <DailyPlan {...core} now={now} day={day} onNote={onNote} onTask={onTask}/>
       )}
       {widget.kind==='googleTasks'&&<GoogleTasksWidget disabled={disabled} listId={widget.settings.listId||''} onList={listId=>change(doc=>{const current=readDashboard(doc).widgets[widget.id];return updateWidget(doc,widget.id,{settings:{...current.settings,listId}});})}/>}
       {widget.kind==='reading'&&<ReadingWidget uid={bookScope(user?.uid)} user={user} doc={doc} settings={widget.settings} today={today} disabled={disabled} onRead={onRead} onLibrary={onLibrary} onSelect={bookHash=>change(doc=>{const w=readDashboard(doc).widgets[widget.id];return updateWidget(doc,widget.id,{settings:{...w.settings,bookHash}});})} onUpdateSettings={patch=>change(doc=>{const w=readDashboard(doc).widgets[widget.id];return updateWidget(doc,widget.id,{settings:{...w.settings,...patch}});})}/>}
       {widget.kind==='quotes'&&<QuotesWidget nodes={doc.tables.bullets as NoteNode[]} source={widget.settings.source} onNote={onNote}/>}
       {widget.kind==='study'&&<StudyWidget open={open} disabled={disabled} expanded={!mobile||!!widget.settings.mobileExpanded} doc={doc} now={now} onStudy={onStudy}/>}
      </div>
     </article>
    </div>)}
   </DashboardBoard>}
  </div>

  <span className="dash-sr-only" role="status">{announcement}</span>
  {moving&&<LibraryDialog title="Move to tab" onClose={()=>setMoving('')}>
   <div className="dash-move-tabs">{tabs.filter(t=>t.id!==activeTab).map(t=>{
    const full=visibleWidgets(value,t.id).length>=WIDGET_LIMIT;
    return <button key={t.id} disabled={disabled||full} onClick={()=>{
     change(doc=>moveToTab(doc,moving,t.id));setMoving('');selectTab(t.id);
    }}>{t.title}{full?' · Full':''}<Icon name="forward" size={15}/></button>;
   })}</div>
  </LibraryDialog>}
  {library&&<LibraryDialog title="Add widget" onClose={()=>setLibrary(false)}><div className="dash-library"><input className="dash-library-search" type="search" aria-label="Search widgets" placeholder="Find a widget…" value={query} onChange={e=>setQuery(e.target.value)}/>
   {!results.length&&!feedWidgets.available.length&&<p role="status">No matching widgets. <button onClick={()=>setQuery('')}>Clear search</button></p>}
   <div className="dash-library-grid">{feedWidgets.available.map(item=><button key={item.kind} className="dash-library-card" aria-label={'Add '+item.title+' widget'} onClick={()=>{if(feedWidgets.toggle(item.kind,true)){setLibrary(false);setAnnouncement(item.title+' widget added.')}else{setLibrary(false);setError('Cannot save local widget preferences.')}}}><Icon name="feeds" size={18}/><strong>{item.title}</strong><small>{item.description} Pinned above this tab on this device.</small><span className="dash-library-add"><Icon name="plus" size={16}/></span></button>)}{results.map(item=><button key={item.kind} className={`dash-library-card dash-library-${item.kind}`} disabled={disabled||widgets.length>=WIDGET_LIMIT} aria-label={`Add ${item.title} widget`} onClick={()=>{change(doc=>addWidget(doc,item.kind,()=>crypto.randomUUID(),activeTab));setLibrary(false);setAnnouncement(`${item.title} widget added.`);}}><WidgetPreview kind={item.kind}/><strong>{item.title}</strong><small>{item.description}</small><span className="dash-library-add"><Icon name="plus" size={16}/></span></button>)}</div><small className="dash-library-note">Grid widgets, layout and habits are saved with your workspace.</small></div></LibraryDialog>}
  {settingsWidget&&!settingsWidget.removed&&<WidgetSettings key={settingsWidget.id} widget={settingsWidget} disabled={disabled} onClose={()=>setSettingsId(null)} onSave={(title,patch)=>change(doc=>{
   const current=readDashboard(doc).widgets[settingsWidget.id],settings={...current.settings,...patch};
   const reset=current.kind==='focus'&&['focus','short','long'].some(key=>settings[key]!==current.settings[key]);
   return updateWidget(doc,settingsWidget.id,{title:title??current.title,settings,...(reset?{timer:undefined}:{})});
  })}/>}
 </section>;
}
