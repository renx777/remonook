// Which AI answers structured requests (flashcards, MCQs, lists, outlines, mind maps, diagrams, voice
// grading): RemoNook AI (Workers AI, the default) or Kado (free, ad-supported; opt-in per account on
// this device). See docs/AI-KADO.md. Everything else always uses RemoNook AI.
import {useEffect,useState} from 'react';
import {accountLocalKey} from './data-store';
import {KADO_OPERATIONS} from './ai-contract.mjs';

export type AiProvider='remonook'|'kado';
const KEY='remo-ai-provider',EVENT='remo-ai-provider';
export function aiProvider():AiProvider{try{return localStorage.getItem(accountLocalKey(KEY))==='kado'?'kado':'remonook';}catch{return 'remonook';}}
export function setAiProvider(value:AiProvider){try{localStorage.setItem(accountLocalKey(KEY),value);}catch{}window.dispatchEvent(new Event(EVENT));}
export function useAiProvider():AiProvider{const [v,setV]=useState(aiProvider);useEffect(()=>{const read=()=>setV(aiProvider());window.addEventListener(EVENT,read);window.addEventListener('storage',read);return ()=>{window.removeEventListener(EVENT,read);window.removeEventListener('storage',read);};},[]);return v;}
/** Adds `provider:'kado'` to a /ai/generate or /ai/grade body when the person chose Kado and it applies. */
export function withProvider(path:string,body:any){
  if(!body||typeof body!=='object'||aiProvider()!=='kado')return body;
  if(path==='grade'||path==='/ai/grade'||(path==='generate'&&KADO_OPERATIONS.includes(body.operation)&&body.mode==='general'))return {...body,provider:'kado'};
  return body;
}
/** One quiet line about who answered, or null. */
export function providerNote(event:any):string|null{
  if(event?.provider==='kado')return 'Answered by Kado.';
  if(event?.fallback)return `${event.fallback}; answered by RemoNook AI.`;
  return null;
}
export const KADO_DISCLOSURE='The question and the notes you send are processed by Kado, which runs DeepSeek on Microsoft Azure and says it does not train on them. RemoNook uses Kado only for flashcards, MCQs, lists, outlines, mind maps, diagrams and spoken-answer grading. Kado leaves ads out of these. Any answer that still mentions a sponsored offer is discarded, and RemoNook AI answers instead. Photos, images, dictation and search by meaning always stay with RemoNook AI.';
