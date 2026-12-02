// Kado (kado.so): free, ad-supported OpenAI-compatible inference, used only when a person opts in and
// only for RemoNook's structured JSON requests (flashcards, MCQs, lists, outlines, mind maps, diagrams,
// answer grading). Kado says it adds no sponsored offers to strict JSON requests; every answer is still
// checked (sponsoredContent) and anything doubtful is answered by Workers AI instead. See docs/AI-KADO.md.
//
// The key is the Worker secret KADO_API_KEY (never in code or config). Kado needs an opaque per-person
// `safety_identifier`: an HMAC of the account id, so Kado never sees the account id itself.
import {sponsoredContent} from '../src/ai-contract.mjs';

const ENDPOINT='https://api.kado.so/v1/chat/completions';
/** Kado allows 200 requests a day per person before slowing down; RemoNook stays below that. */
export const KADO_DAILY=150;
export const kadoAvailable=env=>typeof env.KADO_API_KEY==='string'&&env.KADO_API_KEY.length>8;
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
export async function safetyIdentifier(env,uid){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode('remonook-kado-v1:'+env.KADO_API_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return 'rn_'+hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(uid))).slice(0,40);
}
/** Why Kado could not answer; the caller falls back to Workers AI with this reason. */
export class KadoUnavailable extends Error{constructor(reason){super(reason);this.reason=reason;}}

/**
 * One JSON chat completion. Returns the parsed object, already checked for sponsored content.
 * Throws KadoUnavailable('busy' | 'refused' | 'invalid' | 'sponsored').
 */
export async function kadoJson(env,uid,{messages,maxTokens=2048,signal,fetcher=fetch,timeoutMs=45000}){
 const body={model:'kado',messages,max_tokens:maxTokens,temperature:.2,stream:false,response_format:{type:'json_object'},safety_identifier:await safetyIdentifier(env,uid)};
 const wait=AbortSignal.timeout(timeoutMs),abort=signal?AbortSignal.any([signal,wait]):wait;
 let r;try{r=await fetcher(ENDPOINT,{method:'POST',signal:abort,headers:{Authorization:'Bearer '+env.KADO_API_KEY,'Content-Type':'application/json','x-kado-web-search':'off'},body:JSON.stringify(body)});}
 catch{throw new KadoUnavailable('busy');}
 if(r.status===401||r.status===403)throw new KadoUnavailable('refused');
 if(!r.ok)throw new KadoUnavailable(r.status===429||r.status>=500?'busy':'invalid');
 let data;try{data=await r.json();}catch{throw new KadoUnavailable('invalid');}
 const choice=data?.choices?.[0],text=choice?.message?.content;
 if(choice?.finish_reason&&choice.finish_reason!=='stop')throw new KadoUnavailable('invalid');
 if(typeof text!=='string'||!text.trim()||text.length>40000)throw new KadoUnavailable('invalid');
 // Sponsored blocks can only come from Kado; check the raw text too, in case they sit outside the JSON.
 if(sponsoredContent(text))throw new KadoUnavailable('sponsored');
 let value;try{value=JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));}catch{throw new KadoUnavailable('invalid');}
 if(sponsoredContent(value))throw new KadoUnavailable('sponsored');
 return value;
}
/** Readable fallback notes for the app. */
export const FALLBACK_NOTE={busy:'Kado was busy',refused:'Kado is unavailable',invalid:'Kado’s answer was not usable',sponsored:'Kado’s answer included a sponsored offer',limit:'Today’s Kado allowance is used'};
