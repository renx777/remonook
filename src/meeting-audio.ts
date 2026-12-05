// Meeting recording and transcription helpers. Two ways to record:
// - "chunks": complete one-minute files, each sent to RemoNook AI (/ai/transcribe, Whisper) as it ends,
//   so the transcript grows live and nothing long is held in memory;
// - "continuous": one recording for Gemini with the person's own key (sent inline when it stops).
// Audio is never stored in notes. A draft (transcript so far, and for Gemini the audio parts) is kept in
// this device's IndexedDB until the meeting is saved or discarded, so a closed tab loses nothing.
import type {User} from 'firebase/auth';
import {CLOUD_API} from './cloud-config';
import {toMono16k,wavChunks} from './meeting-notes.mjs';

const TYPES=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm'];
export const CHUNK_MS=60_000;
export const pickType=()=>TYPES.find(t=>typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported(t))||'';

export async function aiCall(user:Pick<User,'getIdToken'>|null,path:string,init:RequestInit={}){
 if(!user)throw Object.assign(Error('Sign in to use RemoNook AI for this, or connect your own Gemini key.'),{code:'signed_out'});
 const r=await fetch(CLOUD_API+path,{...init,headers:{Authorization:'Bearer '+await user.getIdToken(),...(init.headers||{})},cache:'no-store'});
 const v=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(v.error||'RemoNook AI is unavailable. Try again.'),{code:v.code,status:r.status});
 return v;
}
/** One audio file (at most ~2 minutes, under 3 MiB) → text via RemoNook AI. */
export async function transcribeChunk(user:Pick<User,'getIdToken'>|null,blob:Blob,signal?:AbortSignal):Promise<{text:string;duration:number;remainingSeconds?:number}>{
 const v=await aiCall(user,'/ai/transcribe?id='+crypto.randomUUID(),{method:'POST',headers:{'Content-Type':blob.type||'audio/webm'},body:blob,signal});
 return {text:typeof v.text==='string'?v.text:'',duration:Number(v.duration)||0,remainingSeconds:v.remainingSeconds};
}
export const blobBase64=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=()=>reject(Error('The recording could not be prepared.'));r.readAsDataURL(blob);});

type RecorderOptions={mode:'chunks'|'continuous';bitrate:number;onChunk?:(blob:Blob,startSeconds:number)=>void;onPart?:(blob:Blob)=>void};
/** Records a meeting from a microphone stream, with pause and resume. */
export class MeetingRecorder{
 private rec:MediaRecorder|null=null;private timer=0;private parts:Blob[]=[];private activeMs=0;private since=0;private chunkStart=0;
 state:'idle'|'recording'|'paused'|'stopped'='idle';
 constructor(private stream:MediaStream,private o:RecorderOptions){}
 private type=pickType();
 elapsed(){return (this.activeMs+(this.state==='recording'?Date.now()-this.since:0))/1000;}
 private segment(){
  const rec=new MediaRecorder(this.stream,{...(this.type?{mimeType:this.type}:{}),audioBitsPerSecond:this.o.bitrate}),parts:Blob[]=[],start=this.elapsed();
  rec.ondataavailable=e=>{if(e.data.size){parts.push(e.data);if(this.o.mode==='continuous'){this.parts.push(e.data);this.o.onPart?.(e.data);}}};
  rec.onstop=()=>{if(this.o.mode==='chunks'){const blob=new Blob(parts,{type:rec.mimeType||this.type||'audio/webm'});if(blob.size>=256)this.o.onChunk?.(blob,start);if(this.state==='recording')this.segment();}};
  this.rec=rec;
  if(this.o.mode==='continuous'){rec.start(10_000);return;}
  rec.start();this.chunkStart=start;clearTimeout(this.timer);this.timer=window.setTimeout(()=>{if(rec.state==='recording')rec.stop();},CHUNK_MS);
 }
 start(){this.state='recording';this.since=Date.now();this.segment();}
 pause(){if(this.state!=='recording')return;this.activeMs+=Date.now()-this.since;this.state='paused';
  if(this.o.mode==='continuous')this.rec?.pause();else{clearTimeout(this.timer);if(this.rec?.state==='recording')this.rec.stop();}}
 resume(){if(this.state!=='paused')return;this.state='recording';this.since=Date.now();
  if(this.o.mode==='continuous')this.rec?.resume();else this.segment();}
 /** Stops recording; resolves with the whole recording in continuous mode. */
 stop():Promise<Blob|null>{
  if(this.state==='recording')this.activeMs+=Date.now()-this.since;
  this.state='stopped';clearTimeout(this.timer);
  return new Promise(resolve=>{
   const rec=this.rec,done=()=>{this.stream.getTracks().forEach(t=>t.stop());resolve(this.o.mode==='continuous'&&this.parts.length?new Blob(this.parts,{type:rec?.mimeType||this.type||'audio/webm'}):null);};
   if(rec&&rec.state!=='inactive'){const prev=rec.onstop;rec.onstop=e=>{(prev as any)?.call(rec,e);done();};rec.stop();}else done();
  });
 }
 get mimeType(){return this.rec?.mimeType||this.type||'audio/webm';}
}

/** Decodes an uploaded recording and splits it into 16 kHz mono WAV files of 60 s (about 1.9 MB each). */
export async function fileToWavChunks(file:Blob):Promise<{chunks:Blob[];duration:number}>{
 const Ctx=(window as any).AudioContext||(window as any).webkitAudioContext;if(!Ctx)throw Error('This browser cannot read audio files.');
 const ctx=new Ctx();
 try{
  const audio:AudioBuffer=await ctx.decodeAudioData(await file.arrayBuffer()).catch(()=>{throw Error('This audio file could not be read. Try MP3, M4A, WAV or WebM.');});
  const channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i));
  const files=wavChunks(toMono16k(channels,audio.sampleRate),16000,60);
  return {chunks:files.map(b=>new Blob([b],{type:'audio/wav'})),duration:audio.duration};
 }finally{ctx.close?.();}
}

// ---- Draft kept on this device until saved or discarded ----
export type MeetingDraft={account:string;target:string;startedAt:number;transcript:string;seconds:number;route:'remonook'|'gemini';parts?:Blob[];mimeType?:string};
const DB='remonook-meeting',STORE='draft';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function tx<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>|void):Promise<T|undefined>{
 try{const db=await open();return await new Promise<T|undefined>((resolve,reject)=>{const t=db.transaction(STORE,mode),req=run(t.objectStore(STORE));t.oncomplete=()=>{db.close();resolve(req?req.result:undefined);};t.onerror=()=>{db.close();reject(t.error);};});}catch{return undefined;}
}
export const saveDraft=(d:MeetingDraft)=>tx('readwrite',s=>{s.put(d,'current');});
export const loadDraft=async(account:string)=>{const d=await tx<MeetingDraft>('readonly',s=>s.get('current'));return d&&d.account===account&&(d.transcript.trim()||d.parts?.length)?d:null;};
export const clearDraft=()=>tx('readwrite',s=>{s.delete('current');});
