// Meeting notes: record a meeting (or upload a recording, or paste a transcript), get a transcript,
// summarise it into Summary / Decisions / Next actions / Discussion, review and edit, then add it as one
// undoable branch. With the person's own Gemini key the audio and transcript go from this device to
// Google; otherwise RemoNook AI transcribes (30 minutes a day) and summarises. Audio is never kept.
import {useEffect,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import {Icon} from './icons';
import './photo-notes.css';
import './meeting-notes.css';
import {geminiKeyInUse} from './ai-provider';
import {geminiTranscribe,geminiMeeting,GeminiError,GEMINI_AUDIO_BYTES} from './gemini.mjs';
import {MEETING_LIMITS,timeMark,formatDuration,validateMeetingResult} from './meeting-notes.mjs';
import {MeetingRecorder,aiCall,transcribeChunk,blobBase64,fileToWavChunks,saveDraft,loadDraft,clearDraft,type MeetingDraft} from './meeting-audio';

export type MeetingAction={text:string;owner:string;due:string};
export type MeetingResult={title:string;summary:string[];decisions:string[];actions:MeetingAction[];topics:{title:string;points:string[]}[];participants:string[]};
export type MeetingSave={result:MeetingResult;transcript:string;duration:number;keepTranscript:boolean;date:string};
type Phase='choose'|'recording'|'transcribing'|'transcript'|'summarizing'|'review';
const GEMINI_MAX_SECONDS=75*60;
const clock=(s:number)=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${r}`:`${m}:${r}`;};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const lines=(a:string[])=>a.join('\n'),unlines=(s:string)=>s.split('\n').map(x=>x.trim()).filter(Boolean);
const fallbackCodes=['quota','busy','model'];

export function MeetingNotes({user,account,target,targetTitle,disabled,onSave,onClose}:{user:Pick<User,'getIdToken'>|null;account:string;target:string;targetTitle:string;disabled:boolean;onSave:(v:MeetingSave)=>Promise<void>|void;onClose:()=>void}){
 const gemini=geminiKeyInUse();
 const [phase,setPhase]=useState<Phase>('choose'),[source,setSource]=useState<'record'|'upload'|'paste'>('record');
 const [error,setError]=useState(''),[info,setInfo]=useState(''),[left,setLeft]=useState<number|null>(null),[daily,setDaily]=useState(1800);
 const [seconds,setSeconds]=useState(0),[paused,setPaused]=useState(false),[pending,setPending]=useState(0),[progress,setProgress]=useState('');
 const [transcript,setTranscript]=useState(''),[title,setTitle]=useState(''),[result,setResult]=useState<MeetingResult|null>(null),[keep,setKeep]=useState(true),[draft,setDraft]=useState<MeetingDraft|null>(null);
 const r=useRef({rec:null as MeetingRecorder|null,abort:new AbortController(),queue:Promise.resolve(),tick:0,lock:null as any,level:0 as number,ctx:null as AudioContext|null,startedAt:0,text:'',seconds:0,parts:[] as Blob[]});
 const root=useRef<HTMLElement>(null),meter=useRef<HTMLSpanElement>(null),busy=phase==='recording'||phase==='transcribing'||phase==='summarizing';
 const route:'remonook'|'gemini'=gemini?'gemini':'remonook';

 useEffect(()=>{root.current?.focus();
  aiCall(user,'/ai/status').then(v=>{if(typeof v.audioRemainingSeconds==='number')setLeft(v.audioRemainingSeconds);if(v.audioDailySeconds)setDaily(v.audioDailySeconds);}).catch(()=>{});
  loadDraft(account).then(d=>{if(d&&d.target===target)setDraft(d);});
  return()=>{const s=r.current;s.abort.abort();clearInterval(s.tick);cancelAnimationFrame(s.level);s.ctx?.close().catch(()=>{});s.lock?.release?.().catch(()=>{});if(s.rec&&s.rec.state!=='stopped')void s.rec.stop();};},[]);

 const append=(text:string,start:number)=>{if(!text.trim())return;const s=r.current;s.text=(s.text?s.text+'\n':'')+timeMark(start)+' '+text.trim();setTranscript(s.text);};
 const persist=()=>{const s=r.current;void saveDraft({account,target,startedAt:s.startedAt,transcript:s.text,seconds:s.rec?s.rec.elapsed():s.seconds,route,...(route==='gemini'?{parts:s.parts,mimeType:s.rec?.mimeType}:{})});};
 const limitHit=(e:any)=>e?.code==='audio_limit'||e?.status===429;

 // RemoNook AI: one queue, so chunks are transcribed in order.
 const enqueue=(blob:Blob,start:number)=>{setPending(n=>n+1);const s=r.current;
  s.queue=s.queue.then(async()=>{try{const v=await transcribeChunk(user,blob,s.abort.signal);if(typeof v.remainingSeconds==='number')setLeft(v.remainingSeconds);append(v.text,start);persist();}
   catch(e:any){if(s.abort.signal.aborted)return;setError(limitHit(e)?e.message+' The transcript so far is kept.':e.message);if(limitHit(e)&&s.rec?.state==='recording')void stop();}
   finally{setPending(n=>n-1);}});};

 const record=async()=>{
  setError('');setInfo('');
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw Error('This browser cannot record audio.');
   if(route==='remonook'&&left!==null&&left<=0)throw Error(`Your ${daily/60} transcription minutes for today are used. Upload or paste a transcript, or connect your own Gemini key.`);
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).catch(()=>{throw Error('Allow microphone access to record the meeting.');});
   const s=r.current;s.text='';s.parts=[];s.startedAt=Date.now();setTranscript('');
   s.rec=new MeetingRecorder(stream,route==='gemini'?{mode:'continuous',bitrate:24000,onPart:b=>{s.parts.push(b);persist();}}:{mode:'chunks',bitrate:32000,onChunk:enqueue});
   s.rec.start();setPhase('recording');setPaused(false);
   try{s.lock=await (navigator as any).wakeLock?.request('screen');}catch{}
   // Level meter.
   try{const Ctx=(window as any).AudioContext||(window as any).webkitAudioContext;const ctx:AudioContext=new Ctx();s.ctx=ctx;const an=ctx.createAnalyser();an.fftSize=512;ctx.createMediaStreamSource(stream).connect(an);const data=new Uint8Array(an.fftSize);
    const loop=()=>{an.getByteTimeDomainData(data);let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v-128));if(meter.current)meter.current.style.setProperty('--level',String(Math.min(1,peak/64)));s.level=requestAnimationFrame(loop);};loop();}catch{}
   const max=route==='gemini'?GEMINI_MAX_SECONDS:Math.max(60,left??daily);
   s.tick=window.setInterval(()=>{const t=s.rec?.elapsed()||0;setSeconds(t);if(t>=max&&s.rec?.state==='recording'){setInfo(route==='gemini'?'Recordings stop at 75 minutes.':'Recording stopped at your remaining transcription minutes.');void stop();}},250);
  }catch(e){setError((e as Error).message);}
 };
 const pause=()=>{const rec=r.current.rec;if(!rec)return;if(rec.state==='recording'){rec.pause();setPaused(true);}else{rec.resume();setPaused(false);}};
 async function stop(){
  const s=r.current,rec=s.rec;if(!rec||rec.state==='stopped')return;
  clearInterval(s.tick);cancelAnimationFrame(s.level);s.ctx?.close().catch(()=>{});s.ctx=null;s.lock?.release?.().catch(()=>{});
  s.seconds=rec.elapsed();setSeconds(s.seconds);
  const blob=await rec.stop();setPhase('transcribing');
  if(route==='gemini'&&blob){await transcribeWhole(blob);return;}
  setProgress('Finishing the transcript…');await s.queue;finishTranscript();
 }
 // Gemini (own key) for a whole recording; RemoNook AI in 60 s WAV parts when Gemini can't.
 async function transcribeWhole(blob:Blob,duration?:number){
  const s=r.current;setError('');
  if(gemini&&blob.size<=GEMINI_AUDIO_BYTES){
   try{setProgress('Gemini is transcribing the recording…');const text=await geminiTranscribe(gemini,blob.type||'audio/webm',await blobBase64(blob),{signal:s.abort.signal});s.text=text;setTranscript(text);persist();finishTranscript();return;}
   catch(e:any){if(s.abort.signal.aborted)return;if(!(e instanceof GeminiError)||!fallbackCodes.includes(e.code)){setError(e.message);setPhase('choose');return;}setInfo(e.message+' RemoNook AI is transcribing instead.');}
  }else if(gemini)setInfo('This recording is too large for Gemini in one request; RemoNook AI is transcribing it in parts.');
  try{
   setProgress('Preparing the audio…');const {chunks,duration:d}=await fileToWavChunks(blob);if(!s.seconds)s.seconds=duration||d;
   for(let i=0;i<chunks.length;i++){if(s.abort.signal.aborted)return;setProgress(`Transcribing minute ${i+1} of ${chunks.length}…`);
    try{const v=await transcribeChunk(user,chunks[i],s.abort.signal);if(typeof v.remainingSeconds==='number')setLeft(v.remainingSeconds);append(v.text,i*60);persist();}
    catch(e:any){if(s.abort.signal.aborted)return;setError(limitHit(e)?`${e.message} ${i} of ${chunks.length} minutes were transcribed; the rest of the recording isn't.`:e.message);if(limitHit(e)||!s.text)break;}}
   finishTranscript();
  }catch(e){if(!s.abort.signal.aborted){setError((e as Error).message);setPhase('choose');}}
 }
 const finishTranscript=()=>{const s=r.current;setProgress('');if(!s.text.trim()){setError(e=>e||'No speech was transcribed.');setPhase('choose');return;}setTranscript(s.text);setPhase('transcript');};
 const upload=async(file:File)=>{setError('');setInfo('');const s=r.current;s.text='';s.startedAt=Date.now();s.seconds=0;setTranscript('');setPhase('transcribing');await transcribeWhole(file);};
 const resume=async(d:MeetingDraft)=>{const s=r.current;s.text=d.transcript;s.seconds=d.seconds;s.startedAt=d.startedAt;setDraft(null);
  if(d.route==='gemini'&&d.parts?.length&&!d.transcript.trim()){setPhase('transcribing');await transcribeWhole(new Blob(d.parts,{type:d.mimeType||'audio/webm'}),d.seconds);return;}
  setTranscript(d.transcript);setPhase('transcript');};
 const discardDraft=()=>{void clearDraft();setDraft(null);};

 const summarize=async()=>{
  const text=transcript.trim();if(text.length<40){setError('The transcript is too short to summarise.');return;}
  const s=r.current;setPhase('summarizing');setError('');const meta={title:title.trim(),date:today()};
  try{
   if(gemini){try{const v=await geminiMeeting(gemini,text,meta,{signal:s.abort.signal}) as MeetingResult;setResult(v);setPhase('review');return;}
    catch(e:any){if(s.abort.signal.aborted)return;if(!(e instanceof GeminiError)||!fallbackCodes.includes(e.code))throw e;setInfo(e.message+' RemoNook AI is summarising instead.');}}
   const v=await aiCall(user,'/ai/meeting',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),transcript:text.slice(0,MEETING_LIMITS.transcript),...meta}),signal:s.abort.signal});
   setResult(validateMeetingResult(v) as MeetingResult);setPhase('review');
  }catch(e){if(!s.abort.signal.aborted){setError((e as Error).message);setPhase('transcript');}}
 };
 const save=async()=>{if(!result)return;setError('');
  try{await onSave({result:{...result,actions:result.actions.filter(a=>a.text.trim())},transcript,duration:r.current.seconds,keepTranscript:keep,date:today()});void clearDraft();onClose();}
  catch(e){setError((e as Error).message);}};
 const close=()=>{if(busy&&!confirm('Stop and close? The transcript so far stays on this device for next time.'))return;onClose();};
 const action=(i:number,patch:Partial<MeetingAction>)=>setResult(v=>v&&{...v,actions:v.actions.map((a,j)=>j===i?{...a,...patch}:a)});
 const routeNote=route==='gemini'?'Recorded here and transcribed by Gemini with your own key (sent to Google). Up to 75 minutes.':`Transcribed by RemoNook AI${left!==null?` · ${Math.floor(left/60)} of ${daily/60} minutes left today`:''}. Audio is not kept.`;

 return <div className="photo-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={root} tabIndex={-1} className="photo-dialog meeting-dialog" role="dialog" aria-label="Meeting notes" onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.stopPropagation();onClose();}}}>
   <header><div><small>MEETING NOTES</small><h2>Add under “{targetTitle.slice(0,60)||'this bullet'}”</h2></div><button className="icon-button" aria-label="Close meeting notes" onClick={close}><Icon name="close"/></button></header>
   <div className="photo-body">
    {draft&&phase==='choose'&&<div className="meeting-draft" role="status"><span>An unsaved meeting from {new Date(draft.startedAt).toLocaleString()} ({formatDuration(draft.seconds)}) is on this device.</span><span><button className="study-primary" onClick={()=>void resume(draft)}>Resume</button><button className="study-text-button" onClick={discardDraft}>Discard</button></span></div>}
    {phase==='choose'&&<>
     <div className="photo-mode" role="radiogroup" aria-label="Source">{([['record','Record'],['upload','Upload a recording'],['paste','Paste a transcript']] as const).map(([k,l])=><button key={k} role="radio" aria-checked={source===k} onClick={()=>{setSource(k);setError('');}}>{l}</button>)}</div>
     {source==='record'&&<div className="meeting-start"><button className="meeting-record" disabled={disabled} onClick={()=>void record()} aria-label="Start recording"><Icon name="mic" size={28}/></button><p>Start recording when the meeting begins. Keep this tab open; on a phone, keep the screen on.</p></div>}
     {source==='upload'&&<div className="photo-pick"><Icon name="music" size={30}/><label className="photo-file"><input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(f);}}/>Choose a recording</label><small>M4A, MP3, WAV, WebM or Ogg.{gemini?' Up to 14 MB goes to Gemini in one request.':''}</small></div>}
     {source==='paste'&&<label className="field-label">Transcript from Zoom, Teams, Meet or elsewhere<textarea rows={10} value={transcript} maxLength={MEETING_LIMITS.transcript} placeholder="Paste the transcript here" onChange={e=>{setTranscript(e.target.value);r.current.text=e.target.value;}}/></label>}
     <p className="photo-note">{source==='paste'?(gemini?'Summarised by Gemini with your own key.':'Summarised by RemoNook AI.'):routeNote}</p>
    </>}
    {phase==='recording'&&<div className="meeting-live">
     <div className="meeting-clock"><span ref={meter} className={'meeting-level'+(paused?' paused':'')} aria-hidden="true"/><strong aria-live="off">{clock(seconds)}</strong><span>{paused?'Paused':'Recording'}</span></div>
     <div className="meeting-controls"><button className="study-text-button" onClick={pause}>{paused?'Resume':'Pause'}</button><button className="study-primary" onClick={()=>void stop()}>Stop and transcribe</button></div>
     {route==='remonook'&&<pre className="meeting-transcript" aria-live="polite">{transcript||(pending?'Transcribing the first minute…':'The transcript appears here minute by minute.')}</pre>}
     <p className="photo-note">{routeNote} Phones may stop recording when the screen locks.</p>
    </div>}
    {(phase==='transcribing'||phase==='summarizing')&&<div className="meeting-working" role="status"><span className="meeting-spinner" aria-hidden="true"/>{phase==='summarizing'?'Writing the meeting notes…':progress||'Transcribing…'}{transcript&&phase==='transcribing'&&<pre className="meeting-transcript">{transcript}</pre>}</div>}
    {phase==='transcript'&&<>
     <label className="field-label">Meeting title (optional)<input value={title} maxLength={100} placeholder="Weekly sync" onChange={e=>setTitle(e.target.value)}/></label>
     <label className="field-label">Transcript · you can correct it before summarising<textarea rows={12} value={transcript} onChange={e=>{setTranscript(e.target.value);r.current.text=e.target.value;}}/></label>
    </>}
    {phase==='review'&&result&&<div className="photo-result meeting-review">
     <label className="field-label">Title<input value={result.title} maxLength={100} onChange={e=>setResult({...result,title:e.target.value})}/></label>
     <label className="field-label">Summary · one point per line<textarea rows={5} value={lines(result.summary)} onChange={e=>setResult({...result,summary:e.target.value.split('\n')})} onBlur={e=>setResult({...result,summary:unlines(e.target.value)})}/></label>
     <label className="field-label">Decisions · one per line<textarea rows={3} value={lines(result.decisions)} onChange={e=>setResult({...result,decisions:e.target.value.split('\n')})} onBlur={e=>setResult({...result,decisions:unlines(e.target.value)})}/></label>
     <fieldset className="meeting-actions"><legend>Next actions · added as tasks</legend>
      {result.actions.map((a,i)=><div key={i} className="meeting-action"><input aria-label={`Action ${i+1}`} value={a.text} onChange={e=>action(i,{text:e.target.value})}/><input aria-label={`Owner of action ${i+1}`} placeholder="Owner" value={a.owner} onChange={e=>action(i,{owner:e.target.value})}/><input aria-label={`Due date of action ${i+1}`} type="date" value={a.due} onChange={e=>action(i,{due:e.target.value})}/><button className="icon-button" aria-label={`Remove action ${i+1}`} onClick={()=>setResult({...result,actions:result.actions.filter((_,j)=>j!==i)})}><Icon name="close" size={14}/></button></div>)}
      <button className="study-text-button" onClick={()=>setResult({...result,actions:[...result.actions,{text:'',owner:'',due:''}]})}>Add an action</button>
     </fieldset>
     {result.topics.length>0&&<details className="meeting-topics"><summary>Discussion · {result.topics.length} topic{result.topics.length===1?'':'s'}</summary><ul>{result.topics.map((t,i)=><li key={i}><strong>{t.title}</strong>{t.points.length>0&&<ul>{t.points.map((p,j)=><li key={j}>{p}</li>)}</ul>}</li>)}</ul></details>}
     {result.participants.length>0&&<p className="photo-note">Participants: {result.participants.join(', ')}</p>}
     <label className="meeting-keep"><input type="checkbox" checked={keep} onChange={e=>setKeep(e.target.checked)}/>Keep the transcript (collapsed under the notes)</label>
    </div>}
    {info&&<p className="photo-note" role="status">{info}</p>}
    {error&&<p className="photo-error" role="alert">{error}</p>}
   </div>
   <footer>
    <span>{phase==='review'?'Summary, decisions, tasks and discussion · one undo step':phase==='transcript'?`${transcript.length.toLocaleString()} characters`:'Nothing is added until you review it'}</span>
    {phase==='choose'&&source==='paste'&&<button className="study-primary" disabled={transcript.trim().length<40||disabled} onClick={()=>void summarize()}>Summarise</button>}
    {phase==='transcript'&&<button className="study-primary" disabled={disabled} onClick={()=>void summarize()}>Summarise</button>}
    {phase==='review'&&<span className="meeting-footer-buttons"><button className="study-text-button" onClick={()=>setPhase('transcript')}>Back</button><button className="study-primary" disabled={disabled} onClick={()=>void save()}>Add meeting notes</button></span>}
   </footer>
  </section></div>;
}
