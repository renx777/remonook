import {sharedTasksRoute} from './shared-tasks.mjs';
import {reserveAttachment,FILE_LIMIT,ACCOUNT_LIMIT} from './attachment-storage.mjs';
export {FILE_LIMIT,ACCOUNT_LIMIT};
import {reminderPushRoute} from './reminder-push.mjs';
import {aiRoute,aiEnabled} from './ai.mjs';
import {cleanupArticles} from './article-storage.mjs';
import {bookmarksRoute} from './bookmarks.mjs';
import {validateBookmarks} from '../src/bookmarks.mjs';
import {validateReading} from '../src/reading.mjs';
import {booksRoute,cleanupBooks} from './books.mjs';
import {STORAGE_LIMIT,validateReadingBooks} from '../src/book-storage.mjs';
import {googleTasksPublic,googleTasksRoute,googleTasksConfigured,cleanupGoogleTasks} from './google-tasks.mjs';
import {syncV2,loadStored} from './sync-v2.mjs';
import {syncV3,SyncSpace,reserveV3Attachment,finishV3Attachment,isV3Account} from './sync-v3.mjs';
export {SyncSpace};
import {mcpEndpoint,mcpManage} from './mcp.mjs';
import {inboxEmailRoute,receiveEmail,domainOf} from './inbox-email.mjs';
import {igdbConfigured,igdbRoute} from './igdb.mjs';
import {youtubeRoute} from './youtube.mjs';
import {kadoAvailable} from './kado.mjs';
import {oauthPublic,oauthConsent,cleanupOAuth} from './mcp-oauth.mjs';
import { createRemoteJWKSet, jwtVerify } from 'jose';
// This cache contains only Google's public verification keys, never user data.
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export const NOTE_LIMIT = 900 * 1024;
const json = (body, status=200) => Response.json(body, {status});
const fail = (message, status) => { throw Object.assign(new Error(message), {status}); };
export async function readLimited(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) fail('Upload exceeds the size limit.', 413);
  const reader=request.body?.getReader(); if(!reader)return new Uint8Array();
  let size=0;const chunks=[];
  try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();fail('Upload exceeds the size limit.',413);}chunks.push(value);} }
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return bytes;
}
export async function verifyUser(token, project) {
  if(!project)fail("Firebase project is not configured.",503);
  const {payload}=await jwtVerify(token,keys,{algorithms:['RS256'],issuer:`https://securetoken.google.com/${project}`,audience:project,requiredClaims:['sub','exp','iat','auth_time']});
  const now=Date.now()/1000;
  if(!payload.sub||payload.sub.length>128||typeof payload.iat!=='number'||payload.iat>now||typeof payload.auth_time!=='number'||payload.auth_time>now||!['google.com','password'].includes(payload.firebase?.sign_in_provider))fail('Please sign in with Google or email and password.',401);
  return payload.sub;
}
export function validatePayload(value) {
  if(!value||!Number.isSafeInteger(value.baseRevision)||value.baseRevision<0||!value.doc?.tables||!value.doc?.columns||!value.doc?.preferences||!value.doc?.web||!Array.isArray(value.doc.tables.bullets)||!Array.isArray(value.assets))fail('Invalid workspace.',400);
  validateReadingBooks(value.doc.web.readingBooks);validateReading(value.doc.web);validateBookmarks(value.doc.web);
  if(value.assets.length>2000)fail('Too many attachments.',413);
  let total=0;const paths=new Set();for(const a of value.assets){if(typeof a.path!=='string'||!a.path||a.path.length>500||paths.has(a.path)||!/^[a-f0-9]{64}$/.test(a.hash)||!Number.isSafeInteger(a.size)||a.size<0||a.size>FILE_LIMIT||typeof a.type!=='string'||a.type.length>150)fail('Invalid attachment.',400);paths.add(a.path);total+=a.size;}
  if(total>ACCOUNT_LIMIT)fail('Attachments exceed 20 MiB.',413);
  return value;
}
export async function route(request, env, authenticate=(token)=>verifyUser(token,env.FIREBASE_PROJECT_ID),ctx) {
  const url=new URL(request.url);
  if(request.method==='OPTIONS')return new Response(null,{status:204});
  if(url.pathname==='/health'&&request.method==='GET')return json({ok:true,attachments:!!env.FILES,attachmentRecovery:1,syncProtocol:env.SYNC_SPACE?3:2,workdaysSchema:2,taskPlanning:1,calendarPlanning:1,taskRecurrence:1,calendarDaily:1,backgroundReminders:1,authProviders:['google.com','password'],bookStorage:1,bookReader:1,aiAssist:1,aiImage:1,aiEnabled:aiEnabled(env),bookmarkReader:1,mcp:1,mcpOAuth:1,bookmarkCapture:!!env.ARTICLE_CAPTURE&&!!env.ARTICLE_RATE_LIMITER,igdb:igdbConfigured(env),googleTasksConfigured:googleTasksConfigured(env),youtube:!!env.YOUTUBE_API_KEY,kado:kadoAvailable(env),inboxEmail:!!domainOf(env)&&!!env.FILES});
  // Desktop app updates (public: the app checks before anyone signs in). Files are uploaded by
  // the Desktop app workflow to R2 under desktop/<channel>/; builds are signed, and the app only
  // installs updates whose signature matches the key built into it.
  const desktop=(request.method==='GET'||request.method==='HEAD')&&url.pathname.match(/^\/desktop\/(staging|production)\/([A-Za-z0-9][A-Za-z0-9._-]{0,119})$/);
  if(desktop){
    const object=env.FILES&&await env.FILES.get(`desktop/${desktop[1]}/${desktop[2]}`);
    if(!object)return json({error:'Not found'},404);
    const name=desktop[2],type=name.endsWith('.json')?'application/json':name.endsWith('.sig')?'text/plain':name.endsWith('.msi')?'application/x-msi':name.endsWith('.exe')?'application/vnd.microsoft.portable-executable':'application/octet-stream';
    return new Response(request.method==='HEAD'?null:object.body,{headers:{'Content-Type':type,'Content-Length':String(object.size),'Cache-Control':name==='latest.json'?'no-store':'public, max-age=31536000, immutable'}});
  }
  const publicTasks=await googleTasksPublic(request,env);if(publicTasks)return publicTasks;
  // AI apps authenticate with their own access tokens, not Firebase sessions.
  if(url.pathname==='/mcp')return mcpEndpoint(request,env,{readLimited,validatePayload,NOTE_LIMIT});
  if(url.pathname.startsWith('/.well-known/')||['/oauth/register','/oauth/authorize','/oauth/token'].includes(url.pathname)){const r=await oauthPublic(request,env,{readLimited});if(r)return r;}
  // Browsers cannot set headers on a WebSocket, so the live sync connection sends its token in the query.
  const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]||(url.pathname==='/sync/v3/ws'?url.searchParams.get('access_token'):null);if(!token)fail('Sign in required.',401);
  let uid;try{uid=await authenticate(token);}catch{fail('Your session expired. Sign in again.',401);}
  if(url.pathname==='/shared-tasks')return sharedTasksRoute(request,env,uid,readLimited);
  if(url.pathname==='/reminders')return reminderPushRoute(request,env,uid,readLimited);
  if(url.pathname.startsWith('/ai/'))return aiRoute(request,env,uid,{readLimited,waitUntil:ctx?p=>ctx.waitUntil(p):undefined});
  if(url.pathname==='/storage'||url.pathname==='/books'||url.pathname.startsWith('/books/'))return booksRoute(request,env,uid,{readLimited});
  if(url.pathname.startsWith('/integrations/google-tasks/'))return googleTasksRoute(request,env,uid,{readLimited});
  if(url.pathname.startsWith('/integrations/igdb/'))return igdbRoute(request,env,uid);
  if(url.pathname.startsWith('/youtube/'))return youtubeRoute(request,env,uid);
  if(url.pathname.startsWith('/bookmarks/'))return bookmarksRoute(request,env,uid,{readLimited});
  if(url.pathname.startsWith('/mcp/'))return mcpManage(request,env,uid,{readLimited});
  if(url.pathname==='/inbox-email')return inboxEmailRoute(request,env,uid);
  if(url.pathname.startsWith('/oauth/requests/')){const r=await oauthConsent(request,env,uid,{readLimited});if(r)return r;}
  if(url.pathname==='/sync/v2')return syncV2(request,env,uid,{readLimited,validatePayload,NOTE_LIMIT});
  if(url.pathname==='/assets/reconcile')return syncV3(request,env,uid,{readLimited});
  if(url.pathname==='/sync/v3'||url.pathname==='/sync/v3/ws')return syncV3(request,env,uid,{readLimited});
  if(url.pathname==='/workspace'){
    if(request.method==='GET'){
      const row=await env.DB.prepare('SELECT revision, body FROM workspaces WHERE uid=?').bind(uid).first();
      if(!row)return json({revision:0,doc:null,assets:[]});
      row.body=await loadStored(env,row.body);if(row.body===null)fail('Sync is retrying. Try again in a moment.',503);
      if(JSON.parse(row.body).doc?.web?.workdays?.version===2&&!request.headers.get('X-Remo-Capabilities')?.split(',').map(v=>v.trim()).includes('workdays-v2'))fail('Update RemoNook to sync Workdays. Pending edits remain saved on this device.',426);
      if(request.headers.get('If-None-Match')===String(row.revision))return new Response(null,{status:304});
      return json({revision:row.revision,...JSON.parse(row.body)});
    }
    if(request.method==='PUT'){
      const migrated=await env.DB.prepare('SELECT revision FROM sync_documents WHERE uid=?').bind(uid).first();
      if(migrated)fail('An app update is ready. Reload this tab to continue. Your edits remain saved on this device.',426);
      let value;try{value=JSON.parse(new TextDecoder().decode(await readLimited(request,NOTE_LIMIT)));}catch(e){if(e.status)throw e;fail('Invalid JSON.',400);}
      validatePayload(value);
      // Every advertised attachment must already be privately stored for this user.
      if(value.assets.length){if(!env.FILES)fail('Attachment sync is awaiting storage activation.',503);for(const a of value.assets){const found=await env.DB.prepare('SELECT size FROM assets WHERE uid=? AND hash=?').bind(uid,a.hash).first();if(!found||found.size!==a.size)fail('Upload attachments before saving notes.',409);}}
      const body=JSON.stringify({doc:value.doc,assets:value.assets});
      const result=await env.DB.prepare('INSERT INTO workspaces(uid,revision,body,updated_at) SELECT ?,1,?,? WHERE (?=0 OR EXISTS(SELECT 1 FROM workspaces WHERE uid=?)) AND NOT EXISTS(SELECT 1 FROM sync_documents WHERE uid=?) ON CONFLICT(uid) DO UPDATE SET revision=revision+1,body=excluded.body,updated_at=excluded.updated_at WHERE workspaces.revision=? AND NOT EXISTS(SELECT 1 FROM sync_documents WHERE uid=?) RETURNING revision').bind(uid,body,Date.now(),value.baseRevision,uid,uid,value.baseRevision,uid).first();
      // An absent workspace only accepts revision zero (client cannot recreate a deleted account accidentally).
      if(!result)fail('Cloud notes changed on another device.',409);
      return json({revision:result.revision});
    }
  }
  const match=url.pathname.match(/^\/assets\/([a-f0-9]{64})$/);
  if(match){
    if(!env.FILES)fail('Attachment sync is awaiting storage activation.',503);
    const hash=match[1],key=uid+'/'+hash;
    if(request.method==='GET'){
      const object=await env.FILES.get(key);if(!object)fail('Attachment not found.',404);
      return new Response(object.body,{headers:{'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
    }
    if(request.method==='PUT'){
      const bytes=await readLimited(request,FILE_LIMIT);
      const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');if(actual!==hash)fail('Attachment checksum mismatch.',400);
      const v3=await isV3Account(env,uid),lease=v3?await reserveV3Attachment(env,uid,hash,bytes.length):null;
      if(!v3)await reserveAttachment(env,uid,hash,bytes.length);
      let stored=false;try{await env.FILES.put(key,bytes,{httpMetadata:{contentType:'application/octet-stream'}});stored=true;}
      finally{if(lease)try{await finishV3Attachment(env,uid,lease.token,!stored);}catch{console.warn(JSON.stringify({event:'attachment_lease_release_retry'}));}}
      return json({ok:true});
    }
  }
  fail('Not found.',404);
}
export default {
  // Email to Inbox (cloud/inbox-email.mjs). Failures refuse the message so the sender learns it was not saved.
  async email(message,env){try{const r=await receiveEmail(message,env,{validatePayload,NOTE_LIMIT});console.log(JSON.stringify({event:'inbox_email',status:r.status}));}catch(error){console.error(JSON.stringify({event:'inbox_email_error',message:String(error)}));message.setReject('RemoNook could not save this message to Inbox. Try again later.');}},
  async scheduled(controller,env){await cleanupGoogleTasks(env);await cleanupBooks(env);await cleanupArticles(env);await cleanupOAuth(env).catch(()=>{});if(env.AI)await env.DB.prepare('DELETE FROM ai_requests WHERE created_at<?').bind(Date.now()-7*86400000).run();},
  async fetch(request,env,ctx){
    const project=env.FIREBASE_PROJECT_ID,allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
    if(!project||project.startsWith('REPLACE_')||!allowed.length)return json({error:'Environment is not configured.'},503);
    const origin=request.headers.get('Origin'),path=new URL(request.url).pathname,openOAuth=path.startsWith('/.well-known/oauth-')||['/oauth/register','/oauth/token'].includes(path);
    // The RemoNook web clipper (a Chrome/Edge extension) calls /mcp with an OAuth bearer token and no cookies,
    // so its chrome-extension:// origin is accepted there, and only there (docs/WEB-CLIPPER.md).
    const extensionMcp=path==='/mcp'&&!!origin&&/^chrome-extension:\/\/[a-p]{32}$/.test(origin);
    // OAuth discovery, registration and token endpoints are public and credential-free (PKCE); any app may call them.
    if(origin&&!allowed.includes(origin)&&!openOAuth&&!extensionMcp)return json({error:'Origin not allowed.'},403);
    let response;try{response=await route(request,env,undefined,ctx);if(response.webSocket)return response;}catch(error){const status=error.status||500;response=json({error:status===500?'Cloud sync is temporarily unavailable.':error.message,...(['WORKDAYS_CONTEXT_REQUIRED','SYNC_VALIDATION_FAILED'].includes(error.code)?{code:error.code}:{})},status);if(status===500)console.error(JSON.stringify({event:'sync_error',message:String(error)}));}
    const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.set('Vary','Origin');if(origin)headers.set('Access-Control-Allow-Origin',openOAuth&&!allowed.includes(origin)?'*':origin);headers.set('Access-Control-Allow-Headers','Authorization, Content-Type, If-None-Match, X-Sync-Vector, X-Remo-Capabilities');headers.set('Access-Control-Expose-Headers','WWW-Authenticate, MCP-Protocol-Version, Server-Timing, X-Sync-Pull');headers.set('Timing-Allow-Origin',origin||'*');headers.set('Access-Control-Allow-Methods','GET, PUT, POST, DELETE, OPTIONS');headers.set('X-Content-Type-Options','nosniff');
    // A body that is already encoded (gzipped sync pages) must be sent as is, not compressed again.
    return new Response(response.body,{status:response.status,headers,...(headers.get('Content-Encoding')?{encodeBody:'manual'}:{})});
  }
};
