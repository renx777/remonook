import {sharedDocumentProblem} from './sync-diagnostics';
import {workdaysV2} from './workdays-v2.mjs';
import {useEffect,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import {authenticatedUid} from './CloudAccount';
import {CLOUD_API} from './cloud-config';
import {syncOperation,storageAccountKey,digest,type Workspace} from './data';
import {createUiSignal} from './ui-signal';
import {Y,pack,unpack} from './sync-crdt.mjs';
const mergeEncoded=(list:string[])=>pack(Y.mergeUpdates(list.map(unpack)));
type Asset={path:string;hash:string;size:number;type:string};
type Selection={id:string;anchor:number;head:number};
type Apply={state:string;selection?:Selection};
type Options={onNotice?:(message:string)=>void;user:User|null;revision?:number;ready:boolean;get:()=>{doc:Workspace|null;assets:Map<string,Blob>};flush:()=>Promise<unknown>;canApply:()=>boolean;selection?:()=>Selection|null;apply:(doc:Workspace,assets:Map<string,Blob>,sync?:Apply)=>Promise<void>};
export function useCloudSync(options:Options){
 const latest=useRef(options);latest.current=options;
 const acknowledged=useRef<number|null>(null);
 // A live connection tells this device when the account has a newer revision, so the
 // 2-second poll only runs while it is down (and every 30 s as a safety net).
 const live=useRef(false),lastRun=useRef(0),known=useRef(-1);
 const busy=useRef(false),queued=useRef(false),alive=useRef(true),timer=useRef<ReturnType<typeof setTimeout>|null>(null),failures=useRef(0),cache=useRef(new WeakMap<Blob,string>());
 const [signal]=useState(()=>createUiSignal<{status:string;error:string;at?:number}>({status:options.user?'Connecting…':'Device only',error:'',at:0}));
 const setStatus=(status:string)=>{if(signal.get().status!==status)signal.set({...signal.get(),status});};
 const setError=(error:string)=>{if(signal.get().error!==error)signal.set({...signal.get(),error});};
 async function request(path:string,init:RequestInit={}){
  const user=latest.current.user;if(!user||authenticatedUid()!==user.uid)throw Error('Sign in again to continue saving to your account.');
  const owner=storageAccountKey(),token=await user.getIdToken().catch((e:any)=>{throw Object.assign(Error('Could not refresh your sign-in'+(e?.code?` (${e.code})`:'')+'.'),{auth:true});});const verify=()=>{if(storageAccountKey()!==owner||latest.current.user?.uid!==user.uid||authenticatedUid()!==user.uid)throw Object.assign(Error('Workspace changed.'),{deferred:true});};verify();
  const headers=new Headers(init.headers);headers.set('Authorization','Bearer '+token);headers.set('X-Remo-Capabilities','workdays-v2');
  const r=await fetch(CLOUD_API+path,{...init,headers,signal:AbortSignal.timeout(30000),cache:'no-store'}).catch((e:any)=>{throw Object.assign(e instanceof Error?e:Error(String(e)),{network:true});});verify();
  if(!r.ok&&r.status!==304){const data=await r.json().catch(()=>({}));throw Object.assign(Error(data.error||'Your changes are saved on this device. Reconnecting…'),{status:r.status,code:data.code});}return r;
 }
 async function manifest(files:Map<string,Blob>){const out:Asset[]=[];for(const [path,blob]of files){let hash=cache.current.get(blob);if(!hash){hash=await digest(await blob.arrayBuffer());cache.current.set(blob,hash);}out.push({path,hash,size:blob.size,type:blob.type});}return out.sort((a,b)=>a.path.localeCompare(b.path));}
 async function materialize(assets:Asset[]){const local=latest.current.get(),known=await manifest(local.assets),byPath=new Map(known.map(a=>[a.path,a])),files=new Map<string,Blob>();
  for(const a of assets){if(byPath.get(a.path)?.hash===a.hash){files.set(a.path,local.assets.get(a.path)!);continue;}
   const bytes=await(await request('/assets/'+a.hash)).arrayBuffer();if(await digest(bytes)!==a.hash)throw Error('Attachment verification failed.');
   const blob=new Blob([bytes],{type:a.type});cache.current.set(blob,a.hash);files.set(a.path,blob);
  }return files;
 }
 /** Pulls every page since a revision. With `store`, each page is saved as it arrives;
  without, pages are merged and returned (first sync on this device). */
 async function pullAll(work:(operation:string,args?:any)=>Promise<any>,since:number,store=false){
  let after='',target='',merged:any={protocol:3,revision:since,updates:{}};
  for(;;){
   const r=await(await request(`/sync/v3?since=${since}&after=${encodeURIComponent(after)}&target=${encodeURIComponent(target)}`)).json();
   if(r.protocol!==3)throw Error('An app update is being prepared. Your edits are saved on this device.');
   if(store)await work('receive',{response:r});else{for(const [b,u] of Object.entries(r.updates||{}))(merged.updates[b]||=[]).push(u);merged.revision=r.revision;}
   if(!r.more)break;after=r.after||'';target=String(r.target||'');if(!r.after)since=r.revision;
  }
  if(!store)merged.updates=Object.fromEntries(Object.entries(merged.updates).map(([b,list]:any)=>[b,list.length===1?list[0]:mergeEncoded(list)]));
  return merged;
 }
 async function retireObsolete(work:(op:string,args?:any)=>Promise<any>,account:string,uid:string,force=false){
  const verify=()=>{if(account!==storageAccountKey()||latest.current.user?.uid!==uid||!alive.current)throw Object.assign(Error('Workspace changed.'),{deferred:true});};
  verify();const retirement=await work('quota-retirement',{force});if(!retirement)return;const since=await work('since');verify();
  const response=await(await request('/assets/reconcile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...retirement,since})})).json();
  verify();await work('quota-retired',{response});if(response.more)await pullAll(work,response.revision,true);
 }
 async function progressWhileQuotaBlocked(work:(op:string,args?:any)=>Promise<any>,account:string,uid:string){
  const verify=()=>{if(account!==storageAccountKey()||latest.current.user?.uid!==uid||!alive.current)throw Object.assign(Error('Workspace changed.'),{deferred:true});};
  for(const mode of ['notes','removals']){
   verify();const progress=await work('quota-progress',{mode});if(!progress)continue;const since=await work('since');verify();
   const response=await(await request('/sync/v3',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...progress,since})})).json();
   verify();await work('quota-receive',{mode,response});if(response.more)await pullAll(work,response.revision,true);
  }
  await retireObsolete(work,account,uid,true);
 }
 async function sync(){
  if(!alive.current||!latest.current.user||!latest.current.ready)return;
  if(busy.current){queued.current=true;return;}
  lastRun.current=Date.now();
  if(timer.current){clearTimeout(timer.current);timer.current=null;}queued.current=false;busy.current=true;
  const syncUid=latest.current.user?.uid;
  const account=storageAccountKey(),verifyScope=()=>{if(account!==storageAccountKey()||latest.current.user?.uid!==syncUid||!alive.current)throw Object.assign(Error('Workspace changed.'),{deferred:true});},work=async(operation:string,args:any={})=>{verifyScope();const result=await syncOperation(operation,args,account);verifyScope();return result;},scopedRequest=(path:string,init:RequestInit={})=>{verifyScope();return request(path,init);};
  // The last step this run reached, so a failure before any request is named (it used to
  // leave "sync pending" with nothing on screen or in the console).
  let step='save';const at=(name:string)=>{step=name;};
  setError('');setStatus('Syncing…');
  
  try{
   if(!navigator.onLine){setStatus('Saved on device · sync pending');return;}
   at('save');await latest.current.flush();
   at('recovery');const notice=await work('recovery-notice');if(notice&&latest.current.onNotice){latest.current.onNotice(notice.message);await work('recovery-notice-shown',{ids:notice.ids});}
   at('status');if(!(await work('status')).initialized){at('first download');
    const response=await pullAll(work,0);
    await latest.current.flush();const current=latest.current.get();if(!current.doc)return;
    await work('initialize',{response,doc:current.doc,assets:await manifest(current.assets)});
   }
   await latest.current.flush();const local=latest.current.get();if(!local.doc)return;
   at('attachments');const stagedFiles=await manifest(local.assets);
   at('stage');await work('stage',{doc:local.doc,assets:stagedFiles});
   // Persist the same stable operation identity before sending it over the network.
   at('outbox');const network=await work('network');
   if(network.inflight){at('upload');
    for(const asset of network.assets){const blob=latest.current.get().assets.get(asset.path);if(blob&&cache.current.get(blob)===asset.hash&&!network.uploaded.includes(asset.hash)){await scopedRequest('/assets/'+asset.hash,{method:'PUT',body:blob});await work('uploaded',{hash:asset.hash});}}
    
    at('send');const response=await(await scopedRequest('/sync/v3',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...network.inflight,since:network.since})})).json();
    await work('receive',{response});
    if(response.more)await pullAll(work,response.revision,true);
   }else{at('download');await pullAll(work,network.since,true);}
   try{await retireObsolete(work,account,syncUid!);}catch(e:any){if(e?.status!==404&&!e?.deferred)console.warn(JSON.stringify({event:'attachment_accounting_retry',status:e?.status||0}));}
   await latest.current.flush();
   const current=latest.current.get(),localAssets=await manifest(current.assets);
   at('compare');const inspected=await work('inspect',{doc:current.doc,assets:localAssets});
   if(inspected.needsApply){
    at('apply');const files=await materialize(inspected.assets);
    await latest.current.flush();
    const assetSnapshot=latest.current.get().assets,newestFiles=await manifest(assetSnapshot);
    if(latest.current.get().assets!==assetSnapshot||!latest.current.canApply()||JSON.stringify(newestFiles)!==JSON.stringify(stagedFiles)){setStatus('Saved on device · sync pending');queued.current=true;return;}
    const applySnapshot=latest.current.get().doc;
    const selection=await work('selection',{state:inspected.state,selection:latest.current.selection?.()});
    const stillCurrent=await work('current',{state:inspected.state});
    if(!stillCurrent||latest.current.get().doc!==applySnapshot||latest.current.get().assets!==assetSnapshot||!latest.current.canApply()){setStatus('Saved on device · sync pending');queued.current=true;return;}
    await latest.current.apply(inspected.doc,files,{state:inspected.state,selection});
   }
   const currentDoc=latest.current.get().doc;
   const remaining=(await work('inspect',{doc:currentDoc,assets:await manifest(latest.current.get().assets)})).remaining;
   if(!remaining)acknowledged.current=currentDoc?.revision??null;
   known.current=await work('since');
   // `at`: when this device last finished a sync with the account (shown with Sync now).
   if(remaining)setStatus('Saved on device · sync pending');else signal.set({...signal.get(),status:'Synced',at:Date.now()});failures.current=0;
   if(remaining)queued.current=true;
  }catch(e:any){
   setStatus('Saved on device · sync pending');
   if(['ATTACHMENT_QUOTA_FULL','ATTACHMENT_MANIFEST_FULL'].includes(e?.code)||e?.status===413&&/^(Attachment storage is full|Attachments exceed 20 MiB|Too many attachments)/.test(e.message)||e?.status===409&&e.message==='An attachment is still uploading.'){
    try{await progressWhileQuotaBlocked(work,account,syncUid!);queued.current=true;}catch(recovery:any){if(recovery?.status&&![404,409].includes(recovery.status))setError(recovery.message);}
   }
   if(e?.status===400&&e?.code==='SYNC_VALIDATION_FAILED'){
    // Repair with the server's own checks, keep originals readable, and send the edits again.
    try{
     await pullAll(work,await work('since'),true);
     const repaired=await work('recover',{reason:e.message});
     if(repaired){latest.current.onNotice?.('Some content could not sync as it was. It was repaired automatically, and the originals are under “Recovered from this device”.');queued.current=true;failures.current=0;return;}
    }catch{/* fall through: show why the server refused */}
   }
   if(!e?.deferred&&[400,401,403,409,413,426].includes(e?.status)&&e?.message!=='An attachment is still uploading.'){
    // The server names what it refused (for example the record or setting that failed its
    // checks). Pending edits stay queued on this device and are retried.
    if(e.status===400)console.warn(JSON.stringify({event:'sync_rejected',message:e.message}));
    setError(e.message);
   }
   // A failure on this device (or a sign-in refresh) repeats on every retry without ever
   // reaching the server: say where it stopped once it has failed twice in a row.
   if(!e?.deferred&&!e?.status&&!e?.network){
    console.warn(JSON.stringify({event:'sync_local_failure',step,name:e?.name||'',message:String(e?.message||e).slice(0,300)}));
    if(failures.current>=1)setError(e?.auth?`${e.message} Sign out and in again if this continues.`:`Sync stopped on this device while preparing changes (${step}): ${String(e?.message||e).slice(0,200)}`);
   }
   // Temporary network failures, races and editor transactions retry quietly.
   failures.current=Math.min(failures.current+1,6);queued.current=true;
  }finally{
   busy.current=false;if(queued.current&&alive.current){const delay=failures.current?Math.min(30000,500*2**failures.current):500;timer.current=setTimeout(()=>void run.current(),delay);}
  }
 }
 const run=useRef(sync);run.current=sync;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(timer.current)clearTimeout(timer.current);};},[]);
 useEffect(()=>{if(!options.user||!options.ready)return;const t=setTimeout(()=>void run.current(),500);return()=>clearTimeout(t);},[options.user?.uid,options.revision,options.ready]);
 useEffect(()=>{
  const user=options.user;if(!user||typeof WebSocket==='undefined')return;
  let ws:WebSocket|null=null,closed=false,retry:ReturnType<typeof setTimeout>|undefined;
  const open=async()=>{
   if(closed)return;
   try{
    const token=await user.getIdToken();if(closed)return;
    ws=new WebSocket(CLOUD_API.replace(/^http/,'ws')+'/sync/v3/ws?access_token='+encodeURIComponent(token));
    ws.onopen=()=>{live.current=true;};
    ws.onmessage=event=>{try{const {revision}=JSON.parse(String(event.data));if(Number(revision)>known.current)void run.current();}catch{/* ignore */}};
    ws.onclose=()=>{live.current=false;ws=null;if(!closed)retry=setTimeout(()=>void open(),5000);};
   }catch{if(!closed)retry=setTimeout(()=>void open(),10000);}
  };
  void open();
  return()=>{closed=true;live.current=false;if(retry)clearTimeout(retry);ws?.close();};
 },[options.user?.uid]);
 useEffect(()=>{if(!options.user)return;const resume=()=>{if(document.visibilityState==='visible')void run.current();},
  // Back online: forget the failures from the offline spell, so a retry comes in about a second
  // rather than after the long back-off built up while offline.
  reconnect=()=>{failures.current=0;resume();};const t=setInterval(()=>{if(live.current&&Date.now()-lastRun.current<30000)return;resume();},2000);window.addEventListener('online',reconnect);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);document.addEventListener('focusout',resume);return()=>{clearInterval(t);window.removeEventListener('online',reconnect);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);document.removeEventListener('focusout',resume);};},[options.user?.uid]);
 return {signal,get status(){return signal.get().status;},get error(){return signal.get().error;},conflict:false,sync,get acknowledgedRevision(){return acknowledged.current;}};
}
