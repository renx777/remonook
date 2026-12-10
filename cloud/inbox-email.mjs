// Email to Inbox (docs/INBOX.md): each account can turn on a private address. Mail sent to it becomes one Inbox
// capture, written through the same server change path as AI apps (commitServerChange). The address is a random
// token; the token -> account map lives in R2 (FILES), so no database change is needed. Rotating it retires the old
// address at once.
import PostalMime from 'postal-mime';
import {commitServerChange} from './sync-v2.mjs';
import {startInboxCapture} from '../src/inbox.mjs';

export const RAW_LIMIT=256*1024,TEXT_LIMIT=20000;
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const ALPHABET='abcdefghijklmnopqrstuvwxyz234567',TOKEN=/^[a-z2-7]{16}$/;
const tokenKey=t=>`inbox-email/token/${t}`,userKey=uid=>`inbox-email/user/${uid}`;

export function newToken(random=n=>crypto.getRandomValues(new Uint8Array(n))){return [...random(16)].map(b=>ALPHABET[b&31]).join('');}
export function addressFor(token,domain){return `in-${token}@${domain}`;}
/** The token in a recipient such as "in-abc…@inbox.example.com" (any case, "+tag" ignored), or null. */
export function tokenFromRecipient(to,domain){
 const m=/^in-([a-z2-7]{16})(?:\+[^@]*)?@(.+)$/i.exec(String(to||'').trim());
 if(!m||(domain&&m[2].toLowerCase()!==domain.toLowerCase()))return null;
 return m[1].toLowerCase();
}
export const domainOf=env=>{const d=(env.INBOX_EMAIL_DOMAIN||'').trim().toLowerCase();return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)?d:'';};
async function current(env,uid){const o=await env.FILES.get(userKey(uid));const t=o?(await o.text()).trim():'';return TOKEN.test(t)?t:'';}

/** GET shows the address, POST creates or replaces it, DELETE turns it off. */
export async function inboxEmailRoute(request,env,uid){
 const domain=domainOf(env);
 if(!domain||!env.FILES)fail('Email to Inbox is not set up on this server yet.',503);
 const old=await current(env,uid);
 if(request.method==='GET')return json({address:old?addressFor(old,domain):null});
 if(request.method==='POST'){
  const token=newToken();
  await env.FILES.put(tokenKey(token),uid);await env.FILES.put(userKey(uid),token);
  if(old)await env.FILES.delete(tokenKey(old));
  return json({address:addressFor(token,domain)});
 }
 if(request.method==='DELETE'){if(old)await env.FILES.delete([tokenKey(old),userKey(uid)]);return json({address:null});}
 fail('Method not allowed.',405);
}

const decodeEntities=s=>s.replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
export function htmlToText(html){
 return decodeEntities(String(html||'').replace(/<(script|style|head)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi,'\n').replace(/<li[^>]*>/gi,'- ').replace(/<[^>]+>/g,''));
}
/** The capture text: subject first, then the body, then who sent it. Quoted replies and signatures are trimmed. */
export function captureText({subject,text,html,from}){
 let body=(text&&text.trim()?text:htmlToText(html)).replace(/\r\n?/g,'\n');
 body=body.split(/\n-- \n/)[0];                                   // signature delimiter
 body=body.split(/\n(?:On .{4,200} wrote:|-{2,} ?Original Message ?-{2,})\s*\n/i)[0]; // quoted reply
 body=body.split('\n').filter(l=>!/^\s*>/.test(l)).join('\n').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 const title=String(subject||'').replace(/\s+/g,' ').trim()||'(no subject)';
 const sender=from?.address?`From: ${from.name?from.name+' <'+from.address+'>':from.address}`:'';
 let out=[title,body,sender].filter(Boolean).join('\n\n');
 if(out.length>TEXT_LIMIT)out=out.slice(0,TEXT_LIMIT-1)+'…';
 return out;
}
const sha=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const uuidFrom=h=>`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`;

/** Cloudflare Email Workers entry point. Unknown addresses and oversized mail are refused; nothing else is kept. */
export async function receiveEmail(message,env,deps,{parse=raw=>PostalMime.parse(raw),commit=commitServerChange}={}){
 const domain=domainOf(env),token=tokenFromRecipient(message.to,domain);
 if(!domain||!env.FILES||!token){message.setReject('Unknown address');return {status:'rejected'};}
 if((message.rawSize||0)>RAW_LIMIT){message.setReject('Message too large for Inbox (256 KB limit)');return {status:'too-large'};}
 const owner=await env.FILES.get(tokenKey(token)),uid=owner?(await owner.text()).trim():'';
 if(!uid||await current(env,uid)!==token){message.setReject('Unknown address');return {status:'rejected'};}
 const raw=await new Response(message.raw).arrayBuffer();
 if(raw.byteLength>RAW_LIMIT){message.setReject('Message too large for Inbox (256 KB limit)');return {status:'too-large'};}
 const mail=await parse(raw),text=captureText({subject:mail.subject,text:mail.text,html:mail.html,from:mail.from});
 const messageId=String(mail.messageId||message.headers?.get?.('Message-ID')||'')||await sha(new Uint8Array(raw).join(','));
 const key=await sha(`email:${uid}:${messageId}`),id=uuidFrom(await sha('capture:'+key));
 const committed=await commit(env,uid,{operationId:uuidFrom(key),requestHash:await sha(text),change:doc=>{const r=startInboxCapture(doc,id,text);return {doc:r.doc,result:{summary:'Email to Inbox',ids:[id]}};}},deps);
 if(committed.replayed)return {status:'duplicate'};
 if(env.DB&&!committed.unchanged)await env.DB.prepare('INSERT INTO mcp_activity(uid,id,token_id,tool,summary,ids,revision,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(uid,crypto.randomUUID(),'email','email',`Email to Inbox: ${text.split('\n')[0].slice(0,80)}`,JSON.stringify([id]),committed.revision,Date.now()).run().catch(()=>{});
 return {status:'added',id};
}
