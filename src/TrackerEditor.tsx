// New / edit tracker sheet (docs/CALENDAR.md). Step 1: a template or start from scratch. Step 2: name, type
// (locked once created), options or unit, an optional goal, the days that count, colour and Stats view.
import {useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type {Workspace} from './data';
import {Icon} from './icons';
import {TEMPLATES,TRACKER_TYPES,TYPE_NAMES,COLORS,VIEW_NAMES,viewsFor,addTracker,updateTracker,archiveTracker,trackersData,fmtMinutes,fmtGoal} from './trackers.mjs';
import {weekdayLetters} from './tracker-stats.mjs';

type Draft={icon:string;why:string;label:string;type:string;options:string;unit:string;step:string;per:string;comparison:string;goal:string;days:number[];color:string;view:string;remind:string};
const ALL=[0,1,2,3,4,5,6];
const ICONS=['🏃','💧','📖','🧘','💪','😴','🥗','💊','✍️','🎸','🧹','🚭'];
const fromDef=(d:any):Draft=>({icon:d.icon||'',why:d.why||'',label:d.label||'',type:d.type||'yesno',options:Array.isArray(d.options)?d.options.join(', '):Object.values(d.options||{}).join(', '),unit:d.unit||'',step:d.step?String(d.step):'',per:d.goal?.per||'',comparison:d.goal?.comparison||'atLeast',goal:d.goal?String(d.goal.value):'',days:d.days||ALL,color:d.color||'',view:d.view||'',remind:d.remind||''});

export function TrackerEditor({doc,id,disabled,weekStart,onChange,onClose}:{doc:Workspace;id?:string|null;disabled:boolean;weekStart:0|1;onChange:(update:(d:Workspace)=>Workspace)=>void;onClose:()=>void}){
 const existing=id?trackersData(doc).definitions[id]:null;
 const [step,setStep]=useState(existing?2:1),[draft,setDraft]=useState<Draft>(()=>fromDef(existing||{type:'yesno'})),[error,setError]=useState('');
 const set=(patch:Partial<Draft>)=>setDraft(d=>({...d,...patch}));
 const used=new Set(Object.values(trackersData(doc).definitions).filter((d:any)=>!d.archived).map((d:any)=>d.label.toLowerCase()));
 const views=viewsFor({type:draft.type,goal:draft.per?{}:undefined});
 const save=()=>{
  try{
   const payload={icon:draft.icon,why:draft.why,label:draft.label,type:draft.type,options:draft.options.split(','),unit:draft.unit,step:draft.step?Number(draft.step):undefined,
    goal:draft.per&&draft.goal!==''?{per:draft.per,comparison:draft.comparison,value:Number(draft.goal)}:undefined,days:draft.days,color:draft.color||undefined,view:views.includes(draft.view)?draft.view:undefined,remind:draft.remind||undefined};
   if(draft.per&&(draft.goal===''||!(Number(draft.goal)>=0)))throw Error('Enter the goal as a number.');
   onChange(d=>existing?updateTracker(d,existing.id,payload):addTracker(d,payload));onClose();
  }catch(e){setError((e as Error).message);}
 };
 const unitWord=draft.type==='duration'?'minutes':draft.type==='yesno'?'yes days':draft.unit||'';
 return <Dialog.Root open onOpenChange={o=>{if(!o)onClose();}}><Dialog.Portal container={document.querySelector('.app')||document.body}><Dialog.Overlay className="tracker-overlay"/>
  <Dialog.Content className="tracker-dialog trk-editor" aria-describedby="trk-editor-help">
   <header><Dialog.Title>{existing?`Edit ${existing.label}`:step===1?'New tracker':draft.label?`New tracker: ${draft.label}`:'New tracker'}</Dialog.Title><Dialog.Close aria-label="Close tracker editor"><Icon name="close" size={20}/></Dialog.Close></header>
   {step===1?<>
    <p id="trk-editor-help" className="cal3-muted">Start from a template, or make your own.</p>
    <div className="trk-templates">
     {TEMPLATES.map(t=><button key={t.key} className={'trk-template '+((t as any).color?'trk-'+(t as any).color:'trk-accent')} disabled={used.has(t.label.toLowerCase())} aria-label={`${t.label} template: ${TYPE_NAMES[t.type as keyof typeof TYPE_NAMES]}, ${t.hint}`} onClick={()=>{setDraft(fromDef(t));setStep(2);}}><i aria-hidden="true"/><strong>{t.label}</strong><small>{t.hint}</small></button>)}
     <button className="trk-template trk-scratch" onClick={()=>{setDraft(fromDef({type:'yesno'}));setStep(2);}}><strong>Start from scratch</strong><small>Yes/no, choice, number or time</small></button>
    </div>
   </>:<form className="trk-form" onSubmit={e=>{e.preventDefault();save();}}>
    <p id="trk-editor-help" className="cal3-muted">{existing?"The type can't change; history is kept.":'Days you don’t log stay as gaps.'}</p>
    <label>Name<input aria-label="Tracker name" required maxLength={40} value={draft.label} onChange={e=>set({label:e.target.value})} placeholder="e.g. Gym"/></label>
    <div className="trk-row trk-icon-row"><label>Icon<input aria-label="Tracker icon" maxLength={16} value={draft.icon} onChange={e=>set({icon:e.target.value})} placeholder="🏃"/></label><div className="trk-icon-picks" role="group" aria-label="Suggested icons">{ICONS.map(i=><button type="button" key={i} aria-pressed={draft.icon===i} aria-label={'Use '+i} onClick={()=>set({icon:draft.icon===i?'':i})}>{i}</button>)}</div></div>
    <label>Why it matters <small className="cal3-muted">optional</small><input aria-label="Why it matters" maxLength={80} value={draft.why} onChange={e=>set({why:e.target.value})} placeholder="e.g. Start the day with energy"/></label>
    <fieldset className="trk-segment"><legend>Type</legend>{TRACKER_TYPES.map(type=><label key={type} className={draft.type===type?'selected':''}><input type="radio" name="trk-type" disabled={!!existing} checked={draft.type===type} onChange={()=>set({type,view:''})}/>{TYPE_NAMES[type as keyof typeof TYPE_NAMES]}</label>)}</fieldset>
    {draft.type==='choice'&&<label>Options, separated by commas<input aria-label="Tracker options" required value={draft.options} onChange={e=>set({options:e.target.value})} placeholder="Great, Okay, Low"/><small className="cal3-muted">2–8 options. Each day has one answer.</small></label>}
    {draft.type==='number'&&<div className="trk-row"><label>Unit<input aria-label="Tracker unit" maxLength={12} value={draft.unit} onChange={e=>set({unit:e.target.value})} placeholder="glasses, km, pages"/></label><label>Step<input aria-label="Tracker step" type="number" min="0.01" step="any" value={draft.step} onChange={e=>set({step:e.target.value})} placeholder="1"/></label></div>}
    {draft.type!=='choice'&&<fieldset className="trk-goal-field"><legend>Goal <small className="cal3-muted">optional</small></legend>
     <div className="trk-row">
      <select aria-label="Goal period" value={draft.per} onChange={e=>set({per:e.target.value,goal:e.target.value&&!draft.goal?(draft.type==='yesno'?(e.target.value==='day'?'1':'3'):''):draft.goal})}><option value="">No goal</option><option value="day">Per day</option><option value="week">Per week</option><option value="month">Per month</option></select>
      {draft.per&&<><select aria-label="Goal comparison" value={draft.comparison} onChange={e=>set({comparison:e.target.value})}><option value="atLeast">At least</option><option value="atMost">At most</option></select>
      <input aria-label="Goal amount" type="number" min="0" step="any" value={draft.goal} onChange={e=>set({goal:e.target.value})}/><span className="cal3-muted">{unitWord}{draft.type==='duration'&&Number(draft.goal)>=60?` (${fmtMinutes(Number(draft.goal))})`:''}</span></>}
     </div>
     {draft.per&&draft.goal!==''&&<small className="cal3-muted">Goal: {fmtGoal({type:draft.type,unit:draft.unit,goal:{per:draft.per,comparison:draft.comparison,value:Number(draft.goal)}})}</small>}
    </fieldset>}
    <fieldset className="trk-days"><legend>Days that count</legend>{weekdayLetters(weekStart).map((l:string,i:number)=>{const day=(weekStart+i)%7,on=draft.days.includes(day);return <label key={day} className={on?'selected':''}><input type="checkbox" aria-label={new Date(Date.UTC(2026,10,1+day)).toLocaleDateString(undefined,{weekday:'long',timeZone:'UTC'})} checked={on} onChange={()=>set({days:on?draft.days.filter(d=>d!==day):[...draft.days,day]})}/>{l}</label>;})}</fieldset>
    <fieldset className="trk-colors"><legend>Colour</legend>{['',...COLORS].map(c=><label key={c||'accent'} title={c?c:'Accent (follows your theme)'} className={(c?'trk-'+c:'trk-accent')+(draft.color===c?' selected':'')}><input type="radio" name="trk-color" aria-label={c?c:"Accent (follows your theme)"} checked={draft.color===c} onChange={()=>set({color:c})}/><i aria-hidden="true"/></label>)}</fieldset>
    <div className="trk-row trk-remind"><label>Remind me<input aria-label="Reminder time" type="time" value={draft.remind} onChange={e=>set({remind:e.target.value})}/></label>{draft.remind&&<button type="button" onClick={()=>set({remind:''})}>No reminder</button>}</div>
    <small className="cal3-muted trk-remind-note">{draft.remind?`A Calendar reminder “Log ${draft.label||'tracker'}” at ${draft.remind} on ${draft.days.length===7?'every day':'the days that count'}. Logging ticks it off.`:'Optional. Adds a Calendar reminder on the days that count.'}</small>
    <label>Stats view<select aria-label="Stats view" value={views.includes(draft.view)?draft.view:views[0]} onChange={e=>set({view:e.target.value})}>{views.map((v:string)=><option key={v} value={v}>{VIEW_NAMES[v as keyof typeof VIEW_NAMES]}</option>)}</select></label>
    {error&&<p role="alert">{error}</p>}
    <div className="trk-form-actions">
     {!existing&&<button type="button" onClick={()=>setStep(1)}>Back</button>}
     {existing&&<button type="button" disabled={disabled} onClick={()=>{try{onChange(d=>archiveTracker(d,existing.id,!existing.archived));onClose();}catch(e){setError((e as Error).message);}}}>{existing.archived?'Restore':'Archive'}</button>}
     <button type="submit" className="trk-primary" disabled={disabled||draft.days.length===0}>{existing?'Save':'Create tracker'}</button>
    </div>
   </form>}
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
