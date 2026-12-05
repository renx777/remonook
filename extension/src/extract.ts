// Runs in the page (injected by the popup or the background worker, only when the person clips).
// Reads the page as the person sees it: title, canonical address, the selection, and for "Save page"
// a readable copy built from the live DOM (so pages behind a sign-in work), like src/local-article.ts.
import {Readability} from '@mozilla/readability';
import DOMPurify from 'dompurify';

type Extracted={url:string;title:string;selection:string;article:any|null;articleError?:string};

function canonical():string{
  const link=document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  try{if(link){const u=new URL(link);if((u.protocol==='https:'||u.protocol==='http:')&&u.hostname.replace(/^www\./,'')===location.hostname.replace(/^www\./,''))return u.href;}}catch{}
  return location.href;
}
function selectionText():string{
  const s=window.getSelection();if(!s||s.isCollapsed)return '';
  // innerText of a clone keeps paragraph breaks.
  const box=document.createElement('div');for(let i=0;i<s.rangeCount;i++)box.append(s.getRangeAt(i).cloneContents());
  box.style.cssText='position:fixed;left:-99999px;top:0;white-space:pre-wrap';document.body.append(box);const text=box.innerText||s.toString();box.remove();
  return text.replace(/\n{3,}/g,'\n\n').trim().slice(0,20000);
}
function readerCopy(url:string){
  const clean=DOMPurify.sanitize(document.documentElement.outerHTML,{WHOLE_DOCUMENT:true,FORBID_TAGS:['img','iframe','object','embed','form','video','audio','source','svg','math','script','style']});
  const doc=new DOMParser().parseFromString(clean,'text/html');
  for(const a of Array.from(doc.querySelectorAll('a[href]'))){try{const link=new URL(a.getAttribute('href')!,url);if(!/^https?:$/.test(link.protocol))a.removeAttribute('href');else a.setAttribute('href',link.href);}catch{a.removeAttribute('href');}}
  const parsed=new Readability(doc,{charThreshold:100,maxElemsToParse:30000}).parse();
  if(!parsed?.textContent||parsed.textContent.trim().length<100)throw Error('No readable article on this page; the link is still saved.');
  return {schema:1,url,title:parsed.title||document.title||new URL(url).hostname,byline:parsed.byline||'',excerpt:(parsed.excerpt||'').slice(0,1000),html:DOMPurify.sanitize(parsed.content||''),text:parsed.textContent,capturedAt:Date.now(),captureVersion:3,imageCount:0};
}
(globalThis as any).__remonookClip=(options:{article?:boolean}={}):Extracted=>{
  const url=canonical(),out:Extracted={url,title:(document.title||'').trim()||new URL(url).hostname,selection:selectionText(),article:null};
  if(options.article){try{out.article=readerCopy(url);}catch(e:any){out.articleError=e?.message||'No readable copy.';}}
  return out;
};
