// Pure helpers for the RemoNook web clipper (no browser APIs), shared by the popup, the background
// worker and the tests.

export const SNAPSHOT_LIMIT=2*1024*1024;

const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
/** PKCE: a random verifier and its S256 challenge. */
export async function pkce(random=n=>crypto.getRandomValues(new Uint8Array(n))){
 const verifier=b64url(random(48));
 const challenge=b64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 return {verifier,challenge};
}
export const randomState=(random=n=>crypto.getRandomValues(new Uint8Array(n)))=>b64url(random(18));

/** "#reading, ai  later" → ['reading','ai','later'] (max 20). */
export function parseTags(value){return [...new Set(String(value||'').split(/[,\s]+/).map(t=>t.replace(/^#/,'').trim()).filter(Boolean))].slice(0,20);}

/** Only http(s) pages can be clipped (not chrome://, the Web Store, PDFs viewers…). */
export function clippable(url){try{const u=new URL(url);return (u.protocol==='http:'||u.protocol==='https:')&&!/^(chrome|microsoftedge)\.google\.com$|^chromewebstore\.google\.com$|^microsoftedge\.microsoft\.com$/.test(u.hostname);}catch{return false;}}

/** The reader copy, or null when there is none or it is over the 2 MB limit. */
export function snapshotOrNull(article){
 if(!article||typeof article.html!=='string'||!article.html.trim())return null;
 const size=new TextEncoder().encode(JSON.stringify(article)).length;
 return size<=SNAPSHOT_LIMIT?article:null;
}

/** Arguments for the server's `clip` tool. */
export function clipArgs({url,title,kind,selection='',note='',tags='',article=null,keepCopy=true,key}){
 const args={url,title:String(title||'').trim().slice(0,300),kind,idempotency_key:key};
 if(selection.trim())args.selection=selection.trim().slice(0,20000);
 if(note.trim())args.note=note.trim().slice(0,5000);
 const list=Array.isArray(tags)?tags:parseTags(tags);if(list.length&&kind!=='selection')args.tags=list;
 const snap=kind==='page'&&keepCopy?snapshotOrNull(article):null;if(snap)args.snapshot=snap;
 return args;
}

/** A readable message for a failed save. */
export function saveError(status,body){
 if(status===401)return 'Sign in to RemoNook again.';
 if(status===403)return 'This clipper isn’t allowed to save. Sign in again and allow writing.';
 if(status===413)return 'This page is too large to save.';
 if(status===429)return 'Too many saves at once. Try again in a minute.';
 const text=body?.error?.message||body?.result?.content?.[0]?.text||body?.error||'';
 return text?String(text).slice(0,300):'RemoNook couldn’t save this. Try again.';
}
