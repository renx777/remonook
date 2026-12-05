import {validateGradeInput,gradePrompt,validateGrade} from '../src/voice-review.mjs';
import {photoPrompt,validatePhotoResult,PHOTO_MODES,PHOTO_LIMITS} from '../src/photo-notes.mjs';
import {meetingPrompt,validateMeetingResult,MEETING_LIMITS} from '../src/meeting-notes.mjs';
import {validateFillRequest,traitFillPrompt,validateTraitFill} from '../src/trait-fill-contract.mjs';
import {AI_MODEL,AI_VERSION,AI_STRUCTURE_OPERATIONS,AI_INPUT_BYTES,AI_OUTPUT_TOKENS,byteLength,validateAiInput,validateAiResult} from '../src/ai-contract.mjs';
import {researchSearch} from './ai-search.mjs';
import {KADO_OPERATIONS,aiMessages} from '../src/ai-contract.mjs';
import {kadoJson,kadoAvailable,KadoUnavailable,KADO_DAILY,FALLBACK_NOTE} from './kado.mjs';
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const fail=(message,status=400,code)=>{throw Object.assign(Error(message),{status,code});};
const IMAGE_MODEL='@cf/black-forest-labs/flux-1-schnell', IMAGE_STEPS=4;
const IMAGE_RESERVED=120, IMAGE_BYTES=2*1024*1024;
// Dictation: Whisper large-v3-turbo costs about 46.63 neurons per audio minute; reserve 56 (20% margin).
// A chunk is at most two minutes; the reservation is settled to the measured duration afterwards.
const AUDIO_MODEL='@cf/openai/whisper-large-v3-turbo', AUDIO_BYTES=3*1024*1024, AUDIO_SECONDS=120, AUDIO_DAILY_SECONDS=1800;
// 30 minutes a day, shared by dictation and meeting recordings (Gemini with the person's own key has no limit here).
export const audioReserve=seconds=>Math.max(1,Math.ceil(Math.min(Math.max(seconds,1),3600)/60*56));
const AUDIO_TYPES=/^audio\/(webm|ogg|mp4|mpeg|mp3|wav|x-wav|x-m4a|aac)\b/;
// Per-account daily allowances for each feature, counted from ai_requests rows by id prefix.
async function kindUsed(env,uid,day,kind){return (await env.DB.prepare('SELECT COALESCE(SUM(reserved),0) AS used FROM ai_requests WHERE uid=? AND day=? AND id LIKE ?').bind(uid,day,kind+':%').first()).used;}
const audioUsed=(env,uid,day)=>kindUsed(env,uid,day,'audio');
// Meaning search: bge-m3 embeddings, about 1.1 neurons per 1,000 tokens; reserve 1.8 per 1,000
// estimated tokens (3 bytes each). 400 neurons a day per account indexes roughly 200,000 tokens.
// Voice review grading: per-account allowance in neurons (about 100+ cards a day), settled to actual use.
const GRADE_DAILY=1500;
// Photo to notes or flashcards: Gemma 4 reads the image (about 13 neurons a page in testing).
// Reserve for up to 1,600 output tokens, settle to actual use; 600 neurons a day per account.
const PHOTO_DAILY=600, PHOTO_RESERVED=Math.ceil((1500*9091+1600*27273)/1e6*1.2);
const IMAGE_TYPES=/^image\/(jpeg|png|webp)$/;
// Meeting summaries and AI fill for Traits: Gemma 4 JSON replies, reserved from input bytes (about 3 per
// token) plus the output budget, settled to measured use. Per-account allowances in neurons a day.
const MEETING_DAILY=1500, MEETING_OUTPUT=2500, TRAITS_DAILY=1500, TRAITS_OUTPUT=1500;
export const textReserve=(bytes,output)=>Math.max(1,Math.ceil((bytes/3*9091+output*27273)/1e6*1.2));
const EMBED_MODEL='@cf/baai/bge-m3', EMBED_DIMS=1024, EMBED_DAILY=400, EMBED_TEXTS=64, EMBED_BYTES=32000;
export const embedReserve=bytes=>Math.max(1,Math.ceil(bytes/3/1000*1.8));
const audioLeft=used=>Math.max(0,Math.floor((audioReserve(AUDIO_DAILY_SECONDS)-used)/56*60));
const base64=bytes=>{let out='';for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out);};
export const aiEnabled=env=>env.AI_ENABLED==='true'&&env.AI_FREE_TIER_CONFIRMED==='true'&&!!env.AI&&!!env.DB;
export async function aiStatus(env,uid,now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10);
 const app=await env.DB.prepare('SELECT COALESCE(SUM(reserved),0) AS used FROM ai_requests WHERE day=?').bind(day).first();
 const audio=await audioUsed(env,uid,day),embed=await kindUsed(env,uid,day,'embed');
 return {enabled:aiEnabled(env),appAvailable:app.used<8000,audioRemainingSeconds:audioLeft(audio),audioDailySeconds:AUDIO_DAILY_SECONDS,meetingAvailable:(await kindUsed(env,uid,day,'meeting'))+textReserve(20000,MEETING_OUTPUT)<=MEETING_DAILY,traitsAvailable:(await kindUsed(env,uid,day,'traits'))+textReserve(4000,TRAITS_OUTPUT)<=TRAITS_DAILY,meaningAvailable:embed<EMBED_DAILY,photoAvailable:(await kindUsed(env,uid,day,'photo'))+PHOTO_RESERVED<=PHOTO_DAILY,voiceReviewAvailable:(await kindUsed(env,uid,day,'grade'))<GRADE_DAILY-20,resetsAt:new Date(Date.parse(day)+86400000).toISOString(),model:AI_MODEL,version:AI_VERSION,
  kado:kadoAvailable(env)?{available:true,remaining:Math.max(0,KADO_DAILY-await kadoUsed(env,uid,day)),operations:[...KADO_OPERATIONS,'grade']}:{available:false}};
}
// ---- Kado (opt-in, structured requests only; docs/AI-KADO.md) ----
async function kadoUsed(env,uid,day){return (await env.DB.prepare("SELECT COUNT(*) AS n FROM ai_requests WHERE uid=? AND day=? AND id LIKE 'kado:%'").bind(uid,day).first())?.n||0;}
/**
 * Tries Kado for one request. Resolves {value} (validated, free of sponsored content) or {reason} for
 * the Workers AI fallback. A row with reserved 1 records the call for the per-account daily count;
 * no prompt or answer is stored.
 */
export async function tryKado(env,uid,requestId,{messages,maxTokens,validate,signal},deps={},now=Date.now()){
 if(!kadoAvailable(env))return {reason:'refused'};
 const day=new Date(now).toISOString().slice(0,10);
 if(await kadoUsed(env,uid,day)>=KADO_DAILY)return {reason:'limit'};
 const id='kado:'+requestId;try{await reserveAi(env,uid,id,1,now);}catch(e){if(e.status===409)throw e;return {reason:'limit'};}
 let ok=false;
 try{const value=validate(await kadoJson(env,uid,{messages,maxTokens,signal,fetcher:deps.fetch}));ok=true;return {value};}
 catch(e){if(e instanceof KadoUnavailable)return {reason:e.reason};return {reason:'invalid'};}
 finally{
  try{await env.DB.prepare('UPDATE ai_requests SET state=?,finished_at=? WHERE uid=? AND id=?').bind(ok?'succeeded':'failed',Date.now(),uid,id).run();}catch{}
  console.log(JSON.stringify({event:'kado_request',result:ok?'completed':'fallback'}));
 }
}
const fallbackFields=reason=>({provider:'remonook',fallback:FALLBACK_NOTE[reason]||FALLBACK_NOTE.busy});
export function aiPrompt(input,sources=[]){
 const {messages,structured}=aiMessages(input,sources);
 const bytes=byteLength(JSON.stringify(messages));if(bytes>AI_INPUT_BYTES)fail('This context is too large. Select fewer notes or shorten the query.');
 // Byte-fallback tokenizers cannot exceed one token per UTF-8 byte; reserve
 // another 512 tokens for the two-message chat template, plus a 20% margin.
 const reserved=Math.ceil(((bytes+512)*9091/1e6+AI_OUTPUT_TOKENS*27273/1e6)*1.2);
 return {messages,reserved,structured};
}
export async function reserveAi(env,uid,id,reserved,now=Date.now()){
 try{await env.DB.prepare('INSERT INTO ai_requests(uid,id,day,minute,reserved,created_at,expires_at) VALUES(?,?,?,?,?,?,?)').bind(uid,id,new Date(now).toISOString().slice(0,10),Math.floor(now/60000),reserved,now,now+120000).run();}
 catch(e){const s=String(e);if(s.includes('UNIQUE'))fail('This request was already submitted. Generate again only if you need a new answer.',409);if(s.includes('ai_daily_limit'))fail('Your 10 daily generations have been used. More are available after 00:00 UTC.',429);if(s.includes('ai_app_limit'))fail('Today’s shared AI allowance is used. Your notes and drafts are still available.',429,'shared_allowance');if(s.includes('ai_minute_limit'))fail('Please wait until the next minute before generating again.',429);if(s.includes('ai_active_limit'))fail('An AI request is already running for your account.',429);fail('AI usage limits could not be verified. Try again later.',503);}
}
async function generateImage(request,env,uid,raw,waitUntil){
 const prompt=typeof raw.prompt==='string'?raw.prompt.trim():'';
 if(!prompt||prompt.length>2048)fail('Enter an image prompt of up to 2,048 characters.');
 if(request.signal.aborted)fail('Request cancelled.',499);
 await reserveAi(env,uid,raw.requestId,IMAGE_RESERVED);
 let success=false;
 try{
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(90000)]);
  signal.throwIfAborted();
  let stop;
  const cancelled=new Promise((_,reject)=>{
   stop=()=>reject(Object.assign(Error('Image generation was interrupted.'),{status:signal.reason?.name==='TimeoutError'?504:499}));
   signal.addEventListener('abort',stop,{once:true});
  });
  let result;
  try{result=await Promise.race([env.AI.run(IMAGE_MODEL,{prompt,steps:IMAGE_STEPS},{signal}),cancelled]);}
  finally{signal.removeEventListener('abort',stop);}
  if(typeof result?.image!=='string'||result.image.length>Math.ceil(IMAGE_BYTES/3)*4)fail('The generated image could not be opened.',502);
  const binary=atob(result.image);
  if(binary.length<4||binary.length>IMAGE_BYTES||!binary.startsWith('\xff\xd8\xff'))fail('The generated image could not be opened.',502);
  const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
  success=true;
  return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }finally{
  waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',Date.now(),uid,raw.requestId).run().catch(()=>{}));
  console.log(JSON.stringify({event:'ai_request',operation:'image',result:success?'completed':'failed',reserved:IMAGE_RESERVED,version:AI_VERSION}));
 }
}

/** Transcribes one recorded chunk. The audio is passed to the model and never stored. */
async function transcribe(request,env,uid,readLimited,waitUntil){
 const requestId=new URL(request.url).searchParams.get('id')||'';
 if(!/^[a-f\d-]{36}$/i.test(requestId))fail('Invalid request identity.');
 if(!AUDIO_TYPES.test(request.headers.get('Content-Type')||''))fail('Send the recording as WebM, Ogg, MP4, MP3 or WAV audio.',415);
 const bytes=await readLimited(request,AUDIO_BYTES);
 if(bytes.length<256)fail('The recording was empty. Try again.');
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 if(audioLeft(await audioUsed(env,uid,day))<=0)fail(`Your ${AUDIO_DAILY_SECONDS/60} transcription minutes for today are used. More are available after 00:00 UTC.`,429,'audio_limit');
 if(request.signal.aborted)fail('Request cancelled.',499);
 const id='audio:'+requestId;
 await reserveAi(env,uid,id,audioReserve(AUDIO_SECONDS),now);
 let success=false,reserved=audioReserve(AUDIO_SECONDS),duration=0;
 try{
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(60000)]);
  let result;
  try{result=await env.AI.run(AUDIO_MODEL,{audio:base64(bytes),vad_filter:true},{signal});}
  catch{fail(signal.aborted?'Transcription was interrupted.':'The recording could not be transcribed. Try again.',signal.aborted?504:502);}
  const text=typeof result?.text==='string'?result.text.replace(/\s+/g,' ').trim():'';
  duration=Number(result?.transcription_info?.duration)||0;
  if(duration>0)reserved=audioReserve(duration);
  if(text.length>20000)fail('The transcript was too long.',502);
  success=true;
  return json({text,language:typeof result?.transcription_info?.language==='string'?result.transcription_info.language:'',duration:Math.round(duration*10)/10,remainingSeconds:audioLeft(await audioUsed(env,uid,day)-audioReserve(AUDIO_SECONDS)+reserved)});
 }finally{
  waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,reserved=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',reserved,Date.now(),uid,id).run().catch(()=>{}));
  console.log(JSON.stringify({event:'ai_request',operation:'transcribe',result:success?'completed':'failed',reserved,durationS:Math.round(duration),bytes:bytes.length,version:AI_VERSION}));
 }
}

/** Grades one spoken flashcard answer against its answer points. Nothing is stored. */
async function gradeAnswer(env,uid,raw,waitUntil,deps={}){
 let input;try{input=validateGradeInput(raw);}catch(e){fail(e.message);}
 const prompt=gradePrompt(input),now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 if(await kindUsed(env,uid,day,'grade')+prompt.reserved>GRADE_DAILY)fail('Today’s voice reviews are used. Reveal and grade cards as usual; more are available after 00:00 UTC.',429,'grade_limit');
 let fallback=null;
 if(raw.provider==='kado'){const k=await tryKado(env,uid,'grade:'+raw.requestId,{messages:prompt.messages,maxTokens:300,validate:v=>validateGrade(v,input.points.length)},deps,now);
  if(k.value)return json({...k.value,provider:'kado'});fallback=fallbackFields(k.reason);}
 const id='grade:'+raw.requestId;await reserveAi(env,uid,id,prompt.reserved,now);let success=false,reserved=prompt.reserved;
 try{
  let result;try{result=await env.AI.run(AI_MODEL,{messages:prompt.messages,max_tokens:200,max_completion_tokens:200,temperature:.1,chat_template_kwargs:{enable_thinking:false},store:false,response_format:{type:'json_object'}},{signal:AbortSignal.timeout(30000)});}catch{fail('The answer could not be checked. Reveal it and grade as usual.',502);}
  const text=typeof result?.response==='string'?result.response:result?.response&&typeof result.response==='object'?JSON.stringify(result.response):result?.choices?.[0]?.message?.content;
  let parsed;try{parsed=typeof text==='string'?JSON.parse(text):null;}catch{parsed=null;}
  if(!parsed)fail('The answer could not be checked. Reveal it and grade as usual.',502);
  const used=Number(result?.usage?.neurons);if(used>0)reserved=Math.max(1,Math.ceil(used*1.2));
  success=true;return json({...validateGrade(parsed,input.points.length),...(fallback||{})});
 }finally{waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,reserved=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',reserved,Date.now(),uid,id).run().catch(()=>{}));}
}

/** Reads a photo of study material into an outline or flashcards. The image is not stored. */
async function readPhoto(request,env,uid,readLimited,waitUntil){
 const url=new URL(request.url),requestId=url.searchParams.get('id')||'',mode=url.searchParams.get('mode')||'';
 if(!/^[a-f\d-]{36}$/i.test(requestId))fail('Invalid request identity.');
 if(!PHOTO_MODES.includes(mode))fail('Choose notes or flashcards.');
 const type=(request.headers.get('Content-Type')||'').split(';')[0].trim();if(!IMAGE_TYPES.test(type))fail('Send a JPEG, PNG or WebP photo.',415);
 const bytes=await readLimited(request,PHOTO_LIMITS.bytes);if(bytes.length<512)fail('The photo was empty.');
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 if(await kindUsed(env,uid,day,'photo')+PHOTO_RESERVED>PHOTO_DAILY)fail('Today’s photo reading is used. More is available after 00:00 UTC.',429,'photo_limit');
 const id='photo:'+requestId;await reserveAi(env,uid,id,PHOTO_RESERVED,now);let success=false,reserved=PHOTO_RESERVED;
 try{
  let result;try{result=await env.AI.run(AI_MODEL,{messages:[{role:'user',content:[{type:'text',text:photoPrompt(mode)},{type:'image_url',image_url:{url:`data:${type};base64,${base64(bytes)}`}}]}],max_tokens:1600,max_completion_tokens:1600,temperature:.2,chat_template_kwargs:{enable_thinking:false},store:false},{signal:AbortSignal.any([request.signal,AbortSignal.timeout(60000)])});}
  catch{fail('The photo could not be read. Try again.',502);}
  const used=Number(result?.usage?.neurons);if(used>0)reserved=Math.max(1,Math.ceil(used*1.2));
  const text=typeof result?.response==='string'?result.response:result?.response&&typeof result.response==='object'?result.response:result?.choices?.[0]?.message?.content;
  let value;try{value=validatePhotoResult(mode,text);}catch(e){fail(e.message,422);}
  success=true;return json(value);
 }finally{waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,reserved=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',reserved,Date.now(),uid,id).run().catch(()=>{}));}
}

/** One JSON reply from Gemma 4 under a per-account allowance; the reservation is settled to measured use. */
async function jsonReply(env,uid,{kind,requestId,messages,bytes,output,daily,limitMessage,failMessage,validate,waitUntil,signal}){
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10),reserve=textReserve(bytes,output);
 if(await kindUsed(env,uid,day,kind)+reserve>daily)fail(limitMessage,429,kind+'_limit');
 const id=kind+':'+requestId;await reserveAi(env,uid,id,reserve,now);let success=false,reserved=reserve;
 try{
  let result;try{result=await env.AI.run(AI_MODEL,{messages,max_tokens:output,max_completion_tokens:output,temperature:.1,chat_template_kwargs:{enable_thinking:false},store:false,response_format:{type:'json_object'}},{signal:AbortSignal.any([signal,AbortSignal.timeout(90000)])});}catch{fail(failMessage,502);}
  const used=Number(result?.usage?.neurons);if(used>0)reserved=Math.max(1,Math.ceil(used*1.2));
  const text=typeof result?.response==='string'?result.response:result?.response&&typeof result.response==='object'?result.response:result?.choices?.[0]?.message?.content;
  let value;try{value=validate(text);}catch(e){fail(e.message,422);}
  success=true;return value;
 }finally{waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,reserved=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',reserved,Date.now(),uid,id).run().catch(()=>{}));
  console.log(JSON.stringify({event:'ai_request',operation:kind,result:success?'completed':'failed',reserved,bytes,version:AI_VERSION}));}
}
/** Summarises a meeting transcript into notes (summary, decisions, actions, topics). Nothing is stored. */
async function summarizeMeeting(request,env,uid,raw,waitUntil){
 let messages;try{messages=meetingPrompt(raw.transcript,{title:typeof raw.title==='string'?raw.title:'',date:typeof raw.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.date)?raw.date:''});}catch(e){fail(e.message);}
 const value=await jsonReply(env,uid,{kind:'meeting',requestId:raw.requestId,messages,bytes:byteLength(messages[1].content),output:MEETING_OUTPUT,daily:MEETING_DAILY,limitMessage:'Today’s meeting summaries are used. Your transcript is kept here; summarise it after 00:00 UTC, or with your own Gemini key.',failMessage:'The meeting could not be summarised. Try again.',validate:validateMeetingResult,waitUntil,signal:request.signal});
 return json(value);
}
/** Suggests Trait values for up to 10 collection items. Items are numbered; nothing is stored. */
async function fillTraits(request,env,uid,raw,waitUntil){
 let input,messages;try{input=validateFillRequest(raw);messages=traitFillPrompt(input.kind,input.fields,input.items);}catch(e){fail(e.message);}
 const ids=input.items.map((_,i)=>String(i+1));
 const values=await jsonReply(env,uid,{kind:'traits',requestId:raw.requestId,messages,bytes:byteLength(messages[1].content),output:TRAITS_OUTPUT,daily:TRAITS_DAILY,limitMessage:'Today’s AI fill is used. More is available after 00:00 UTC, or connect your own Gemini key.',failMessage:'AI fill could not finish this batch. Try again.',validate:text=>validateTraitFill(text,input.fields,ids),waitUntil,signal:request.signal});
 return json({values});
}

/** Embeds note texts for on-device meaning search. Vectors are returned (unit length, as int8) and never stored. */
async function embed(env,uid,raw,waitUntil){
 const texts=Array.isArray(raw.texts)?raw.texts:null;
 if(!texts||!texts.length||texts.length>EMBED_TEXTS||texts.some(t=>typeof t!=='string'||!t.trim()||t.length>2000))fail(`Send 1 to ${EMBED_TEXTS} texts of up to 2,000 characters.`);
 const bytes=texts.reduce((n,t)=>n+new TextEncoder().encode(t).length,0);if(bytes>EMBED_BYTES)fail('Send fewer texts at once.',413);
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10),reserved=embedReserve(bytes);
 if(await kindUsed(env,uid,day,'embed')+reserved>EMBED_DAILY)fail('Today’s meaning-search indexing is used. It continues after 00:00 UTC.',429,'embed_limit');
 const id='embed:'+raw.requestId;await reserveAi(env,uid,id,reserved,now);let success=false;
 try{
  let result;try{result=await env.AI.run(EMBED_MODEL,{text:texts},{signal:AbortSignal.timeout(30000)});}catch{fail('Notes could not be indexed. Try again later.',502);}
  const data=result?.data;if(!Array.isArray(data)||data.length!==texts.length||data.some(v=>!Array.isArray(v)||v.length!==EMBED_DIMS))fail('Notes could not be indexed. Try again later.',502);
  const out=new Int8Array(texts.length*EMBED_DIMS);
  data.forEach((v,i)=>{const norm=Math.hypot(...v)||1;for(let k=0;k<EMBED_DIMS;k++)out[i*EMBED_DIMS+k]=Math.max(-127,Math.min(127,Math.round(v[k]/norm*127)));});
  success=true;
  return json({dims:EMBED_DIMS,vectors:base64(new Uint8Array(out.buffer))});
 }finally{waitUntil(env.DB.prepare('UPDATE ai_requests SET state=?,finished_at=? WHERE uid=? AND id=?').bind(success?'succeeded':'failed',Date.now(),uid,id).run().catch(()=>{}));}
}

export async function aiRoute(request,env,uid,{readLimited,waitUntil=p=>p.catch(()=>{}),fetch:fetcher}){
 const deps={fetch:fetcher};
 const path=new URL(request.url).pathname;
 if(path==='/ai/status'&&request.method==='GET'){try{return json(await aiStatus(env,uid));}catch{return json({error:'AI usage status is unavailable.'},503);}}
 if(!['/ai/generate','/ai/image','/ai/transcribe','/ai/embed','/ai/grade','/ai/photo','/ai/meeting','/ai/traits'].includes(path)||request.method!=='POST')return json({error:'Not found.'},404);
 try{
  if(!aiEnabled(env))fail('AI assist is paused. Your drafts and notes are still available.',503);
  if(path==='/ai/transcribe')return await transcribe(request,env,uid,readLimited,waitUntil);
  if(path==='/ai/photo')return await readPhoto(request,env,uid,readLimited,waitUntil);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))fail('Send a JSON request.',415);
  let raw;try{raw=JSON.parse(new TextDecoder().decode(await readLimited(request,path==='/ai/embed'?40000:path==='/ai/meeting'?MEETING_LIMITS.transcript*3+4000:path==='/ai/traits'?40000:18000)));}catch{fail('Invalid AI request.');}
  if(typeof raw?.requestId!=='string'||!/^[a-f\d-]{36}$/i.test(raw.requestId))fail('Invalid request identity.');
  if(path==='/ai/image')return await generateImage(request,env,uid,raw,waitUntil);
  if(path==='/ai/embed')return await embed(env,uid,raw,waitUntil);
  if(path==='/ai/grade')return await gradeAnswer(env,uid,raw,waitUntil,deps);
  if(path==='/ai/meeting')return await summarizeMeeting(request,env,uid,raw,waitUntil);
  if(path==='/ai/traits')return await fillTraits(request,env,uid,raw,waitUntil);
  let input;try{input=validateAiInput(raw);}catch(e){fail(e.message);}let sources=[];
  if(input.mode==='web'){
   const response=await researchSearch(new Request('https://internal.invalid/api/research/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:input.question})}));
   const value=await response.json();if(!response.ok)fail(value.error,502);
   sources=value.results.slice(0,3).map((s,i)=>({...s,text:s.text.slice(0,900),id:i+1}));
   if(!sources.length)return json({result:{supported:false,text:'Not enough information in these sources.',citations:[]},sources:[]});
  }
  const prompt=aiPrompt(input,sources);if(request.signal.aborted)fail('Request cancelled.',499);
  // Opt-in Kado: only structured operations; Workers AI answers when Kado can't (reserved then).
  const viaKado=raw.provider==='kado'&&KADO_OPERATIONS.includes(input.operation)&&input.mode==='general'&&kadoAvailable(env);
  if(!viaKado)await reserveAi(env,uid,raw.requestId,prompt.reserved);
  const encoder=new TextEncoder(),stream=new TransformStream(),writer=stream.writable.getWriter();let disconnected=false;
  const send=async value=>{if(disconnected)return;try{await writer.write(encoder.encode(JSON.stringify(value)+'\n'));}catch{disconnected=true;}};
  const work=(async()=>{let reader,success=false,reservedFailed=false;const started=Date.now();const timeout=AbortSignal.any([request.signal,AbortSignal.timeout(90000)]);let rejectDeadline;const deadline=new Promise((_,reject)=>{rejectDeadline=()=>reject(Error('AI timed out or was cancelled.'));timeout.addEventListener('abort',rejectDeadline,{once:true});});deadline.catch(()=>{});try{
   await send({type:'progress',message:'Preparing your preview…'});
   let fallback=null;
   if(viaKado){
    const k=await tryKado(env,uid,raw.requestId,{messages:prompt.messages,maxTokens:AI_OUTPUT_TOKENS,validate:v=>validateAiResult(input.operation,v,sources),signal:timeout},deps);
    if(k.value){await send({type:'done',result:k.value,sources,provider:'kado'});success=true;return;}
    fallback=fallbackFields(k.reason);await send({type:'progress',message:fallback.fallback+'; RemoNook AI is answering…'});
    try{await reserveAi(env,uid,raw.requestId,prompt.reserved);}catch(e){await send({type:'error',error:e.status?e.message:'AI could not be reached. Try again later.'});reservedFailed=true;return;}
   }
   const upstream=await Promise.race([env.AI.run(AI_MODEL,{messages:prompt.messages,max_completion_tokens:AI_OUTPUT_TOKENS,max_tokens:AI_OUTPUT_TOKENS,chat_template_kwargs:{enable_thinking:false},temperature:.2,store:false,stream:true,...(prompt.structured?{response_format:{type:'json_object'}}:{})},{signal:timeout}),deadline]);
   reader=upstream.getReader();let buffer='',output='',finished=false;const decoder=new TextDecoder();
   for(;;){const read=reader.read();const {done,value}=await Promise.race([read,deadline]);if(done)break;buffer+=decoder.decode(value,{stream:true});if(buffer.length>100000)throw Error('AI response was too large.');
    const lines=buffer.split('\n');buffer=lines.pop()||'';
    for(const line of lines){if(!line.startsWith('data:'))continue;const payload=line.slice(5).trim();if(payload==='[DONE]')continue;const v=JSON.parse(payload);if(v.error)throw Error('AI provider could not complete the request.');const c=v.choices?.[0];const chunk=c?.delta?.content??v.response??'';if(typeof chunk==='string'){output+=chunk;if(output.length>20000)throw Error('AI response was too large.');if(!prompt.structured&&chunk)await send({type:'text',text:chunk});}if(c?.finish_reason==='stop'||v.done===true)finished=true;if(c?.finish_reason&&c.finish_reason!=='stop')throw Error('The response was incomplete. Generate again to retry.');}
   }
   if(!finished||!output.trim())throw Error('The response was interrupted. Generate again to retry.');
   const result=validateAiResult(input.operation,prompt.structured?JSON.parse(output):{text:output,supported:true,citations:[]},sources);
   await send({type:'done',result,sources,...(fallback||{})});success=true;
  }catch{await send({type:'error',error:'AI could not complete a valid preview. Your draft is kept. Generate again to retry.'});}
  finally{timeout.removeEventListener('abort',rejectDeadline);try{await reader?.cancel();}catch{}if(!reservedFailed&&!(viaKado&&success&&!reader))try{await env.DB.prepare("UPDATE ai_requests SET state=?,finished_at=? WHERE uid=? AND id=?").bind(success?'succeeded':'failed',Date.now(),uid,raw.requestId).run();}catch{}console.log(JSON.stringify({event:'ai_request',operation:input.operation,result:success?'completed':'failed',durationMs:Date.now()-started,reserved:prompt.reserved,version:AI_VERSION}));try{await writer.close();}catch{}}})();
  waitUntil(work);return new Response(stream.readable,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }catch(e){return json({error:e.status?e.message:'AI could not be reached. Try again later.',...(e.code?{code:e.code}:{})},e.status||503);}
}
