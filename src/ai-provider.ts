// Which AI answers, chosen per account on this device in Settings → AI apps:
// - RemoNook AI (Workers AI): the default, for everything.
// - Kado (free, ad-supported): structured requests only (flashcards, MCQs, lists, outlines, mind maps,
//   diagrams, voice grading), through RemoNook's server. docs/AI-KADO.md.
// - Gemini (the person's own key): AI Assist text, photo to notes, voice grading and YouTube summaries,
//   straight from this device to Google. docs/AI-GEMINI.md.
import {useEffect,useState} from 'react';
import {accountLocalKey} from './data-store';
import {KADO_OPERATIONS} from './ai-contract.mjs';
import {movieKey} from './movie-keys';

export type AiProvider='remonook'|'kado'|'gemini';
const KEY='remo-ai-provider',EVENT='remo-ai-provider';
export function aiProvider():AiProvider{try{const v=localStorage.getItem(accountLocalKey(KEY));return v==='kado'||v==='gemini'?v:'remonook';}catch{return 'remonook';}}
/** The Gemini key when Gemini is the chosen AI and a key is connected; '' otherwise. */
export function geminiKeyInUse(){return aiProvider()==='gemini'?movieKey('gemini'):'';}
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
  if(event?.provider==='gemini')return 'Answered by Gemini.';
  if(event?.fallback)return `${event.fallback}; answered by RemoNook AI.`;
  return null;
}
export const KADO_DISCLOSURE='The question and the notes you send are processed by Kado, which runs DeepSeek on Microsoft Azure and says it does not train on them. RemoNook uses Kado only for flashcards, MCQs, lists, outlines, mind maps, diagrams and spoken-answer grading. Kado leaves ads out of these. Any answer that still mentions a sponsored offer is discarded, and RemoNook AI answers instead. Photos, images, dictation, meeting notes, AI fill and search by meaning always stay with RemoNook AI.';
export const GEMINI_DISCLOSURE='RemoNook sends your question, the notes you select, photos you read, YouTube links you summarize, meeting recordings and transcripts, and the titles and Traits of collection items you fill with AI straight from this device to Google’s Gemini API, using your own key. RemoNook’s server never sees the key or these requests. On Gemini’s free tier, Google may use what you send to improve its products, and people may review it. Google’s Gemini API terms apply, including its age and region rules. If Gemini is busy or your free allowance runs out, RemoNook AI answers instead. Dictation, images and search by meaning stay with RemoNook AI.';
