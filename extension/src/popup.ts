import {signedIn,signIn,signOut,saveClip,readTab} from './remonook';
import {clippable} from './clip-core.mjs';

const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const show=(id:string)=>{for(const v of ['signed-out','clip','unsupported'])$(v).hidden=v!==id;};
const status=(text:string,kind:'ok'|'error'|'busy'='busy')=>{const s=$('status');s.textContent=text;s.dataset.kind=kind;s.hidden=!text;};
let tab:any=null,page:{url:string;title:string;selection:string;article:any;articleError?:string}|null=null,busy=false;

async function start(){
  [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!(await signedIn())){show('signed-out');return;}
  if(!tab?.id||!clippable(tab.url||'')){show('unsupported');return;}
  show('clip');
  try{page=await readTab(tab.id,false);}catch{page={url:tab.url,title:tab.title||'',selection:'',article:null};}
  $<HTMLInputElement>('title').value=page.title;$<HTMLInputElement>('url').value=page.url;
  const quote=page.selection;$('selection-box').hidden=!quote;$('selection').textContent=quote.length>400?quote.slice(0,400)+'…':quote;
  $('save-selection').hidden=!quote;
  $<HTMLInputElement>('title').select();
}
async function save(kind:'page'|'selection'){
  if(busy||!tab?.id||!page)return;busy=true;for(const b of document.querySelectorAll<HTMLButtonElement>('button.save'))b.disabled=true;
  const keepCopy=kind==='page'&&$<HTMLInputElement>('keep-copy').checked;
  try{
    status(keepCopy?'Reading the page…':'Saving…');
    let article=null,note='';
    if(keepCopy){const full=await readTab(tab.id,true).catch(()=>null);article=full?.article||null;if(!article)note=full?.articleError||'No readable copy; the link is saved.';}
    status('Saving…');
    const text=await saveClip({url:$<HTMLInputElement>('url').value.trim(),title:$<HTMLInputElement>('title').value,kind,selection:kind==='selection'?page.selection:'',note:$<HTMLTextAreaElement>('note').value,tags:$<HTMLInputElement>('tags').value,article,keepCopy,key:crypto.randomUUID()});
    status(note?text+' '+note:text,'ok');$('open').hidden=false;
  }catch(e:any){status(e?.message||'Couldn’t save. Try again.','error');if(/Sign in/.test(e?.message||'')&&!(await signedIn()))show('signed-out');}
  finally{busy=false;for(const b of document.querySelectorAll<HTMLButtonElement>('button.save'))b.disabled=false;}
}
$('sign-in').addEventListener('click',async()=>{status('Opening RemoNook…');try{await signIn();status('');await start();}catch(e:any){status(e?.message||'Sign-in failed.','error');}});
$('sign-out').addEventListener('click',async()=>{await signOut();status('');show('signed-out');});
$('save-page').addEventListener('click',()=>save('page'));
$('save-selection').addEventListener('click',()=>save('selection'));
$('open').addEventListener('click',()=>{chrome.tabs.create({url:__APP__+'/#app'});window.close();});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))save(page?.selection&&!$('save-selection').hidden&&document.activeElement?.id!=='save-page'?'selection':'page');});
start();
