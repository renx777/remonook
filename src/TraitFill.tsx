// AI fill for Traits: suggests values for a collection's empty columns, 10 items per request, then
// shows every change for review. Applying is one change (one Undo) and refuses notes edited meanwhile.
// With the person's own Gemini key the titles and traits go from this device to Google; otherwise
// RemoNook AI (/ai/traits) answers. Personal fields (Rating, Status…) and links are never filled.
import {useContext,useEffect,useMemo,useRef,useState} from 'react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {auth} from './auth-service';
import {CLOUD_API} from './cloud-config';
import {Icon} from './icons';
import {geminiKeyInUse} from './ai-provider';
import {geminiTraits,GeminiError} from './gemini.mjs';
import {fillableFields,fillCandidates,fillItem,planFill,FILL_LIMITS} from './trait-fill.mjs';
import {applyMoviePlans} from './movie-search.mjs';
import './photo-notes.css';
import './meeting-notes.css';
import './trait-fill.css';

type Field={name:string;type:string;options?:string[]};
type Plan={id:string;text:string;title:string;changes:{key:string;before:string;after:string}[]};
const pick=(id:string,key:string)=>id+'\u0000'+key;

async function serverFill(input:{kind:string;fields:Field[];items:any[]},signal:AbortSignal){
 const user=auth?.currentUser;if(!user)throw Object.assign(Error('Sign in to use AI fill.'),{stop:true});
 const r=await fetch(CLOUD_API+'/ai/traits',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),...input}),signal,cache:'no-store'});
 const v=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(v.error||'AI fill is unavailable. Try again.'),{stop:r.status===429||r.status===401||r.status===403||r.status===503});
 return (v.values||{}) as Record<string,Record<string,string>>;
}

export function TraitFill({items,kind,view,onClose}:{items:{id:string;mirrorSourceId?:string}[];kind:string;view:{fields:string[]|null;recipe:string};onClose:()=>void}){
 const ctx=useContext(NoteMetadataContext)!,gemini=geminiKeyInUse();
 const ids=useMemo(()=>[...new Set(items.map(n=>n.mirrorSourceId||n.id))],[items]);
 const all=useMemo(()=>fillableFields(ctx.doc,ids,view) as Field[],[ids]);
 const [chosen,setChosen]=useState<Set<string>>(()=>new Set(all.map(f=>f.name))),[overwrite,setOverwrite]=useState(false);
 const [plans,setPlans]=useState<Plan[]|null>(null),[picked,setPicked]=useState<Set<string>>(new Set()),[running,setRunning]=useState(false),[progress,setProgress]=useState(''),[message,setMessage]=useState(''),[errors,setErrors]=useState<string[]>([]);
 const abort=useRef<AbortController|null>(null),root=useRef<HTMLElement>(null);
 useEffect(()=>{root.current?.focus();return()=>abort.current?.abort();},[]);
 const fields=all.filter(f=>chosen.has(f.name));
 const targets=useMemo(()=>fillCandidates(ctx.doc,ids,fields,overwrite) as string[],[ids,fields.length,overwrite,ctx.doc]);

 const run=async()=>{
  abort.current?.abort();const c=new AbortController();abort.current=c;setRunning(true);setMessage('');setErrors([]);setPlans(null);
  const results:Record<string,Record<string,string>>={},errs:string[]=[];let useGemini=!!gemini;
  for(let start=0;start<targets.length&&!c.signal.aborted;start+=FILL_LIMITS.items){
   const batch=targets.slice(start,start+FILL_LIMITS.items),list=batch.map(id=>fillItem(ctx.doc,id)).filter(Boolean) as any[];
   setProgress(`Filling ${Math.min(start+batch.length,targets.length)} of ${targets.length}…`);
   const input={kind,fields,items:list.map(({id,...rest})=>rest)};
   try{
    let values:Record<string,Record<string,string>>;
    if(useGemini){try{values=await geminiTraits(gemini,input,{signal:c.signal}) as Record<string,Record<string,string>>;}catch(e:any){if(c.signal.aborted)break;if(!(e instanceof GeminiError)||!['quota','busy','model'].includes(e.code))throw e;useGemini=false;errs.push(e.message+' RemoNook AI is filling the rest.');values=await serverFill(input,c.signal);}}
    else values=await serverFill(input,c.signal);
    list.forEach((it,i)=>{const v=values[String(i+1)];if(v)results[it.id]=v;});
   }catch(e:any){if(c.signal.aborted)break;errs.push(`Items ${start+1}–${start+batch.length}: ${e.message}`);if(e.stop)break;}
  }
  const p=planFill(ctx.doc,results,overwrite) as Plan[];
  setPlans(p);setPicked(new Set(p.flatMap(x=>x.changes.map(ch=>pick(x.id,ch.key)))));setErrors(errs);setProgress('');setRunning(false);
  if(!p.length&&!errs.length)setMessage('No confident values were found for these items.');
 };
 const apply=async()=>{
  if(!plans)return;const chosenPlans=plans.map(p=>({id:p.id,text:p.text,changes:p.changes.filter(ch=>picked.has(pick(p.id,ch.key)))})).filter(p=>p.changes.length);
  try{await ctx.save!(d=>applyMoviePlans(d,chosenPlans));const n=chosenPlans.reduce((a,p)=>a+p.changes.length,0);setMessage(`Filled ${n} value${n===1?'':'s'} in ${chosenPlans.length} item${chosenPlans.length===1?'':'s'}. Undo is available.`);setPlans(null);}
  catch(e:any){setMessage(e.message);}
 };
 const total=plans?.reduce((a,p)=>a+p.changes.length,0)||0,count=picked.size;
 const toggleItem=(p:Plan,on:boolean)=>setPicked(s=>{const n=new Set(s);for(const ch of p.changes)on?n.add(pick(p.id,ch.key)):n.delete(pick(p.id,ch.key));return n;});

 return <div className="photo-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!running)onClose();}}>
  <section ref={root} tabIndex={-1} className="photo-dialog trait-fill" role="dialog" aria-label="Fill with AI" onKeyDown={e=>{if(e.key==='Escape'&&!running){e.stopPropagation();onClose();}}}>
   <header><div><small>FILL WITH AI</small><h2>Suggest missing Traits for {ids.length} item{ids.length===1?'':'s'}</h2></div><button className="icon-button" aria-label="Close Fill with AI" onClick={()=>{abort.current?.abort();onClose();}}><Icon name="close"/></button></header>
   <div className="photo-body">
    {!plans&&<>
     {all.length?<fieldset className="trait-fill-fields"><legend>Fields to fill</legend>{all.map(f=><label key={f.name} className={'trait-fill-chip'+(chosen.has(f.name)?' on':'')}><input type="checkbox" checked={chosen.has(f.name)} disabled={running} onChange={e=>setChosen(s=>{const n=new Set(s);e.target.checked?n.add(f.name):n.delete(f.name);return n;})}/>{f.name}{f.type!=='text'&&<small>{f.type==='select'?'choice':f.type}</small>}</label>)}</fieldset>
      :<p className="photo-note">No columns AI can fill. Add a column such as Director, Year or Author in Properties first.</p>}
     <p className="photo-note">Never filled: your own fields (Rating, Status, progress, Due, Owner, Notes) and links or covers, which AI would have to invent.</p>
     <label className="trait-fill-check"><input type="checkbox" checked={overwrite} disabled={running} onChange={e=>setOverwrite(e.target.checked)}/>Also suggest replacements for values that are already filled</label>
     <p className="photo-note">{targets.length?`${targets.length} item${targets.length===1?'':'s'} to check${ids.length>FILL_LIMITS.run&&targets.length===FILL_LIMITS.run?` (the first ${FILL_LIMITS.run})`:''}, ${FILL_LIMITS.items} per request. `:fields.length?'Every item already has these fields. ':''}{gemini?'Titles and traits go to Gemini with your own key.':'Answered by RemoNook AI.'} Nothing changes until you apply.</p>
    </>}
    {running&&<p className="trait-fill-progress" role="status"><span className="meeting-spinner" aria-hidden="true"/>{progress}<button className="study-text-button" onClick={()=>abort.current?.abort()}>Stop</button></p>}
    {plans&&plans.length>0&&<>
     <p className="trait-fill-warning"><Icon name="help" size={14}/>AI can be wrong. Check each value before applying.</p>
     <ul className="trait-fill-review">{plans.map(p=>{const on=p.changes.filter(ch=>picked.has(pick(p.id,ch.key))).length;return <li key={p.id}>
      <label className="trait-fill-item"><input type="checkbox" checked={on===p.changes.length} ref={el=>{if(el)el.indeterminate=on>0&&on<p.changes.length;}} onChange={e=>toggleItem(p,e.target.checked)}/><b>{p.title||'Untitled'}</b></label>
      <ul>{p.changes.map(ch=><li key={ch.key}><label><input type="checkbox" checked={picked.has(pick(p.id,ch.key))} onChange={()=>setPicked(s=>{const n=new Set(s),k=pick(p.id,ch.key);n.has(k)?n.delete(k):n.add(k);return n;})}/><span className="trait-fill-key">{ch.key}</span>{ch.before&&<s>{ch.before}</s>}<span className="trait-fill-after">{ch.after}</span></label></li>)}</ul>
     </li>;})}</ul>
    </>}
    {errors.map((e,i)=><p key={i} className="photo-error" role="alert">{e}</p>)}
    {message&&<p className={/^Filled/.test(message)?'trait-fill-ok':'photo-note'} role="status">{message}</p>}
   </div>
   <footer>
    <span>{plans?`${count} of ${total} value${total===1?'':'s'} selected · one undo step`:'Nothing changes until you review it'}</span>
    {!plans&&!running&&(/^Filled/.test(message)?<button className="study-primary" onClick={onClose}>Done</button>:<button className="study-primary" disabled={!targets.length||!fields.length||ctx.disabled} onClick={()=>void run()}>Suggest values</button>)}
    {plans&&<span className="trait-fill-buttons"><button className="study-text-button" onClick={()=>{setPlans(null);setErrors([]);}}>Back</button><button className="study-primary" disabled={!count||ctx.disabled} onClick={()=>void apply()}>Apply {count} value{count===1?'':'s'}</button></span>}
   </footer>
  </section></div>;
}
