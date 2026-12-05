// Right-click menus: save the page, the selection or a link without opening the popup.
import {signedIn,saveClip,readTab} from './remonook';
import {clippable} from './clip-core.mjs';

const MENUS=[
  {id:'page',title:'Save page to RemoNook',contexts:['page']},
  {id:'selection',title:'Save selection to RemoNook',contexts:['selection']},
  {id:'link',title:'Save link to RemoNook',contexts:['link']},
];
chrome.runtime.onInstalled.addListener(()=>{chrome.contextMenus.removeAll(()=>{for(const m of MENUS)chrome.contextMenus.create({...m,documentUrlPatterns:['http://*/*','https://*/*']});});});

function badge(tabId:number|undefined,ok:boolean,title:string){
  if(tabId===undefined)return;
  chrome.action.setBadgeBackgroundColor({tabId,color:ok?'#2f7d4f':'#b3261e'});chrome.action.setBadgeText({tabId,text:ok?'✓':'!'});chrome.action.setTitle({tabId,title});
  setTimeout(()=>{chrome.action.setBadgeText({tabId,text:''});chrome.action.setTitle({tabId,title:'Save to RemoNook'});},ok?4000:15000);
}
chrome.contextMenus.onClicked.addListener(async(info:any,tab:any)=>{
  const tabId=tab?.id;
  try{
    if(!(await signedIn())){badge(tabId,false,'Open the RemoNook Clipper and sign in first.');chrome.action.openPopup?.().catch(()=>{});return;}
    let text:string;
    if(info.menuItemId==='link'){
      if(!clippable(info.linkUrl))throw Error('Only web links can be saved.');
      text=await saveClip({url:info.linkUrl,title:info.selectionText||'',kind:'link',key:crypto.randomUUID()});
    }else{
      if(!tabId||!clippable(tab.url))throw Error('This page can’t be saved.');
      const kind=info.menuItemId==='selection'?'selection':'page';
      const page=await readTab(tabId,kind==='page');
      text=await saveClip({url:page.url,title:page.title,kind,selection:kind==='selection'?(page.selection||info.selectionText||''):'',article:page.article,keepCopy:true,key:crypto.randomUUID()});
    }
    badge(tabId,true,text);
  }catch(e:any){badge(tabId,false,e?.message||'Couldn’t save to RemoNook.');}
});
