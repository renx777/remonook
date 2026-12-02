import type {User} from 'firebase/auth';
import {authenticatedUid} from './CloudAccount';
import {CLOUD_API} from './cloud-config';
import {withProvider,geminiKeyInUse} from './ai-provider';
import {geminiAssist,GeminiError} from './gemini.mjs';
export async function aiRequest(user:User|null,path:string,body:unknown,signal:AbortSignal,onEvent?:(event:any)=>void){
 // Gemini with the person's own key: AI Assist text runs on this device, straight to Google. When Gemini
 // is busy or out of free allowance, RemoNook AI answers instead (and says so).
 const gemini=geminiKeyInUse(),b=body as any;
 if(gemini&&path==='generate'&&b?.mode==='general'){
  onEvent?.({type:'progress',message:'Asking Gemini…'});
  try{const result=await geminiAssist(gemini,{operation:b.operation,mode:b.mode,question:String(b.question||'').trim(),context:String(b.context||'')},{signal});
   if(signal.aborted)throw new DOMException('AI request cancelled.','AbortError');
   const done={type:'done',result,sources:[],provider:'gemini'};onEvent?.(done);return done;}
  catch(e:any){if(e?.name==='AbortError'||!(e instanceof GeminiError)||!['quota','busy','model','invalid'].includes(e.code)||!user)throw e;
   const note=e.code==='quota'?'Your Gemini free allowance is used up':'Gemini couldn’t answer';
   onEvent?.({type:'progress',message:note+'; RemoNook AI is answering…'});
   return aiRequest(user,path,{...b,provider:undefined},signal,event=>onEvent?.(event?.type==='done'?{...event,provider:'remonook',fallback:note}:event));}
 }
 if(!user||authenticatedUid()!==user.uid)throw Error('Sign in to use AI assist.');
 const verify=()=>{if(signal.aborted||authenticatedUid()!==user.uid)throw new DOMException('AI request cancelled.','AbortError');};
 const token=await user.getIdToken();verify();
 const response=await fetch(CLOUD_API+'/ai/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(withProvider(path,body)):undefined,signal,cache:'no-store'});verify();
 if(!response.ok){const v=await response.json();verify();throw Object.assign(Error(v.error||'AI is unavailable. Try again.'),{code:v.code,status:response.status});}
 if(path==='image'){
  if(!response.headers.get('Content-Type')?.startsWith('image/jpeg'))throw Error('The image service is unavailable.');
  const image=await response.blob();verify();return image;
 }
 if(!response.headers.get('Content-Type')?.includes('application/x-ndjson')){const v=await response.json();verify();if(v.result)onEvent?.({type:'done',...v});return v;}
 const reader=response.body!.getReader(),decoder=new TextDecoder();let buffer='',done=false;
 try{for(;;){const chunk=await reader.read();verify();if(chunk.done)break;buffer+=decoder.decode(chunk.value,{stream:true});if(buffer.length>100000)throw Error('AI returned too much text.');const lines=buffer.split('\n');buffer=lines.pop()||'';for(const line of lines){if(!line.trim())continue;const e=JSON.parse(line);if(e.type==='error')throw Error(e.error);if(e.type==='done')done=true;onEvent?.(e);}}if(!done)throw Error('The preview was interrupted. Your draft is kept.');}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
