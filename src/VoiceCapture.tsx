// "Speak or paste" (docs/INBOX.md): dictate or paste a ramble, review it as tasks, events and notes, then add
// them in one undoable change. Sorting is local (voice-capture.mjs); dictation needs sign-in.
import {useState} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type {User} from 'firebase/auth';
import type {Workspace} from './data';
import {Icon} from './icons';
import {DictationPill} from './Dictation';
import {structureTranscript,applyVoiceItems} from './voice-capture.mjs';
import {localDate} from './calendar-events.mjs';
import {relativeDay} from './natural-date.mjs';
import './voice-capture.css';

type Item={id:string;kind:'task'|'event'|'note';text:string;input:string;date:string;time:string;minutes:number;priority:number};
const KINDS:[Item['kind'],string][]=[['task','Task'],['event','Event'],['note','Note']];

export function VoiceCapture({user,disabled,onChange,onClose,onDone}:{user:Pick<User,'getIdToken'>|null;disabled:boolean;onChange:(update:(d:Workspace)=>Workspace)=>void;onClose:()=>void;onDone:(message:string)=>void}){
 const today=localDate(),[text,setText]=useState(''),[items,setItems]=useState<Item[]|null>(null),[listening,setListening]=useState(false),[error,setError]=useState('');
 const patch=(id:string,p:Partial<Item>)=>setItems(list=>list!.map(i=>i.id===id?{...i,...p}:i));
 const sort=()=>{const list=structureTranscript(text,today) as Item[];setItems(list);setError(list.length?'':'Nothing to sort yet. Say or type a few things.');};
 const add=()=>{
  if(!items?.length)return;
  try{let counts={task:0,event:0,note:0};onChange(d=>{const r=applyVoiceItems(d,items,today);counts=r.counts;return r.doc;});
   const parts=[[counts.task,'task'],[counts.event,'event'],[counts.note,'note']].filter(([n])=>n).map(([n,w])=>`${n} ${w}${n===1?'':'s'}`);
   onDone(`Added ${parts.join(', ')}`);onClose();}catch(e){setError((e as Error).message);}
 };
 return <Dialog.Root open onOpenChange={o=>{if(!o)onClose();}}><Dialog.Portal container={document.querySelector('.app')||document.body}><Dialog.Overlay className="voice-overlay"/>
  <Dialog.Content className="voice-capture" aria-describedby="voice-capture-help">
   <header><Dialog.Title>Speak or paste</Dialog.Title><Dialog.Close aria-label="Close voice capture"><Icon name="close" size={20}/></Dialog.Close></header>
   <p id="voice-capture-help" className="cal3-muted">Say or type everything on your mind. RemoNook sorts it into tasks, events and notes with their dates; you check the list before anything is added.</p>
   {!items&&<>
    <textarea aria-label="Transcript" value={text} onChange={e=>setText(e.target.value)} placeholder={'Buy milk tomorrow. Remind me to call the dentist Friday at 3pm. Idea: a warmer orange for the logo.'} rows={6}/>
    <div className="voice-capture-actions">
     {user?<button type="button" onClick={()=>setListening(v=>!v)} aria-pressed={listening}><Icon name="mic" size={16}/>{listening?'Stop dictating':'Dictate'}</button>:<small className="cal3-muted">Sign in to dictate; typing or pasting works offline.</small>}
     <button type="button" className="voice-primary" disabled={!text.trim()} onClick={sort}>Sort into items</button>
    </div>
    {listening&&<DictationPill user={user} onText={chunk=>setText(t=>(t?t.trimEnd()+' ':'')+chunk.trim())} onClose={()=>setListening(false)}/>}
   </>}
   {items&&<>
    <ol className="voice-items">{items.map((i,n)=><li key={i.id} className={'is-'+i.kind}>
     <select aria-label={`Kind for item ${n+1}`} value={i.kind} onChange={e=>patch(i.id,{kind:e.target.value as Item['kind']})}>{KINDS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
     <input aria-label={`Item ${n+1}`} value={i.text} onChange={e=>patch(i.id,{text:e.target.value,input:e.target.value})}/>
     <span className="voice-when">{i.kind==='note'?'Inbox':[i.date?relativeDay(i.date,today):i.kind==='event'?'Today':'',i.time,i.priority?['','Low','Medium','High'][i.priority]:''].filter(Boolean).join(' · ')||'No date'}</span>
     <button type="button" className="icon-button" aria-label={`Remove item ${n+1}`} onClick={()=>setItems(list=>list!.filter(x=>x.id!==i.id))}><Icon name="close" size={14}/></button>
    </li>)}</ol>
    <div className="voice-capture-actions"><button type="button" onClick={()=>setItems(null)}>Back</button><button type="button" className="voice-primary" disabled={disabled||!items.length} onClick={add}>Add {items.length} {items.length===1?'item':'items'}</button></div>
   </>}
   {error&&<p role="alert">{error}</p>}
  </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
