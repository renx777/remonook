// Sign-in (OAuth 2.1 + PKCE against RemoNook's own consent screen) and saving through the `clip` tool.
// Tokens stay in chrome.storage.local; only RemoNook's server sees them.
import {pkce,randomState,saveError,clipArgs} from './clip-core.mjs';

declare const __API__:string;
export const API=__API__;
const KEY='remonook-auth';
type Auth={clientId:string;redirect:string;access?:string;refresh?:string;expiresAt?:number;name?:string};

async function load():Promise<Auth|null>{return ((await chrome.storage.local.get(KEY))[KEY] as Auth)||null;}
async function store(a:Auth|null){if(a)await chrome.storage.local.set({[KEY]:a});else await chrome.storage.local.remove(KEY);}
export async function signedIn(){const a=await load();return !!a?.refresh;}

async function tokens(a:Auth,body:Record<string,string>){
  const r=await fetch(API+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:a.clientId,...body})});
  const v=await r.json().catch(()=>({}));if(!r.ok||!v.access_token)throw Error(v.error_description||'Sign-in failed. Try again.');
  const next={...a,access:v.access_token,refresh:v.refresh_token||a.refresh,expiresAt:Date.now()+(Number(v.expires_in)||3600)*1000};await store(next);return next;
}
/** Opens RemoNook's sign-in and consent page; resolves once the clipper is connected. */
export async function signIn(){
  const redirect=chrome.identity.getRedirectURL('remonook');let a=await load();
  if(!a||a.redirect!==redirect){
    const r=await fetch(API+'/oauth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'RemoNook Clipper',redirect_uris:[redirect],token_endpoint_auth_method:'none'})});
    const v=await r.json().catch(()=>({}));if(!r.ok||!v.client_id)throw Error(v.error_description||'RemoNook is unavailable. Try again.');
    a={clientId:v.client_id,redirect};await store(a);
  }
  const {verifier,challenge}=await pkce(),state=randomState();
  const url=new URL(API+'/oauth/authorize');
  for(const [k,v] of Object.entries({response_type:'code',client_id:a.clientId,redirect_uri:redirect,code_challenge:challenge,code_challenge_method:'S256',state,scope:'read write',resource:API+'/mcp'}))url.searchParams.set(k,v);
  const back=await chrome.identity.launchWebAuthFlow({url:url.href,interactive:true});
  if(!back)throw Error('Sign-in was cancelled.');
  const p=new URL(back).searchParams;if(p.get('error'))throw Error(p.get('error_description')||'Sign-in was not allowed.');
  if(p.get('state')!==state||!p.get('code'))throw Error('Sign-in failed. Try again.');
  await tokens(a,{grant_type:'authorization_code',code:p.get('code')!,code_verifier:verifier,redirect_uri:redirect});
}
export async function signOut(){const a=await load();if(a)await store({clientId:a.clientId,redirect:a.redirect});}
async function accessToken(force=false){
  const a=await load();if(!a?.refresh)return null;
  if(!force&&a.access&&(a.expiresAt||0)>Date.now()+60000)return a.access;
  try{return (await tokens(a,{grant_type:'refresh_token',refresh_token:a.refresh})).access!;}catch{await store({clientId:a.clientId,redirect:a.redirect});return null;}
}
/** Saves through the `clip` tool. Retries once with a fresh token; the idempotency key prevents duplicates. */
export async function saveClip(input:Parameters<typeof clipArgs>[0]):Promise<string>{
  const args=clipArgs(input),call=async(token:string)=>fetch(API+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'clip',arguments:args}})});
  let token=await accessToken();if(!token)throw Error('Sign in to RemoNook first.');
  let r=await call(token);if(r.status===401){token=await accessToken(true);if(!token)throw Error('Sign in to RemoNook again.');r=await call(token);}
  const body=await r.json().catch(()=>({}));
  if(!r.ok||body.error||body.result?.isError)throw Error(saveError(r.status,body));
  return body.result?.content?.[0]?.text||'Saved to Inbox.';
}
/** Reads the active tab: title, address, selection and (optionally) a reader copy. */
export async function readTab(tabId:number,article:boolean){
  await chrome.scripting.executeScript({target:{tabId},files:['extract.js']});
  const [r]=await chrome.scripting.executeScript({target:{tabId},func:(a:boolean)=>(globalThis as any).__remonookClip({article:a}),args:[article]});
  return r?.result as {url:string;title:string;selection:string;article:any;articleError?:string};
}
