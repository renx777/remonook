// "Email to Inbox" panel (cloud/inbox-email.mjs): a private address that turns mail into Inbox captures.
import {useEffect,useState} from 'react';
import type {User} from 'firebase/auth';
import {CLOUD_API} from './cloud-config';
import {Icon} from './icons';

type State={status:'loading'|'ready'|'off'|'unavailable'|'error';address:string|null;message?:string};
async function call(user:Pick<User,'getIdToken'>,method:'GET'|'POST'|'DELETE'){
 const r=await fetch(CLOUD_API+'/inbox-email',{method,headers:{Authorization:'Bearer '+await user.getIdToken()},cache:'no-store'});
 const body=await r.json().catch(()=>({}));
 if(r.status===503)return {status:'unavailable',address:null,message:body.error} as State;
 if(!r.ok)throw Error(body.error||'Could not reach RemoNook sync. Try again.');
 return {status:body.address?'ready':'off',address:body.address||null} as State;
}

export function InboxEmail({user,onClose}:{user:Pick<User,'getIdToken'>|null;onClose:()=>void}){
 const [state,setState]=useState<State>({status:user?'loading':'off',address:null}),[busy,setBusy]=useState(false),[copied,setCopied]=useState(false);
 useEffect(()=>{if(!user)return;let live=true;call(user,'GET').then(s=>{if(live)setState(s);}).catch(e=>{if(live)setState({status:'error',address:null,message:e.message});});return()=>{live=false;};},[user]);
 const act=async(method:'POST'|'DELETE')=>{if(!user||busy)return;setBusy(true);setCopied(false);try{setState(await call(user,method));}catch(e){setState(s=>({...s,status:'error',message:(e as Error).message}));}finally{setBusy(false);}};
 const copy=async()=>{if(!state.address)return;try{await navigator.clipboard.writeText(state.address);setCopied(true);}catch{setCopied(false);}};
 return <section className="inbox-action-panel inbox-email" aria-labelledby="inbox-email-title">
  <h3 id="inbox-email-title">Email to Inbox</h3>
  {!user?<p>Sign in to sync to get a private address. Anything you send or forward to it lands here as a capture.</p>
  :state.status==='loading'?<p role="status">Checking your address…</p>
  :state.status==='unavailable'?<p>Email to Inbox is not set up on this server yet.</p>
  :<>
   <p>Send or forward mail to this private address. The subject becomes the capture, with the message underneath. Anyone with the address can add to your Inbox, so make a new one if it leaks.</p>
   {state.address&&<div className="inbox-email-address"><code>{state.address}</code><button type="button" onClick={copy}><Icon name="copy" size={15}/>{copied?'Copied':'Copy'}</button></div>}
   {state.status==='error'&&<p role="alert">{state.message}</p>}
  </>}
  <footer>
   {user&&state.status!=='unavailable'&&state.status!=='loading'&&<>{state.address&&<button type="button" disabled={busy} onClick={()=>act('DELETE')}>Turn off</button>}<button type="button" disabled={busy} onClick={()=>act('POST')}><Icon name="refresh" size={15}/>{state.address?'New address':'Get an address'}</button></>}
   <button type="button" onClick={onClose}>Done</button>
  </footer>
 </section>;
}
