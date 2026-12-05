// Gemini with the person's own API key, called straight from the device: the key and the request go
// only to Google (generativelanguage.googleapis.com), never to RemoNook's server. See docs/AI-GEMINI.md.
// Used, when chosen in Settings → AI apps, for AI Assist text, photo to notes, spoken-answer grading,
// YouTube summaries, meeting transcripts and summaries, and AI fill for Traits. Prompts and result checks are the same ones RemoNook AI uses.
import {aiMessages,validateAiResult} from './ai-contract.mjs';
import {gradePrompt,validateGrade} from './voice-review.mjs';
import {photoPrompt,validatePhotoResult} from './photo-notes.mjs';
import {meetingPrompt,validateMeetingResult} from './meeting-notes.mjs';
import {traitFillPrompt,validateTraitFill} from './trait-fill-contract.mjs';

const API='https://generativelanguage.googleapis.com/v1beta/';
/** Free-tier models: the stable Flash, then Flash-Lite if Flash is unavailable to this key. */
export const GEMINI_MODELS=['gemini-3.8-flash','gemini-3.5-flash-lite'];
export class GeminiError extends Error{constructor(message,code){super(message);this.code=code;}}

/** OpenAI-style messages → Gemini systemInstruction + contents. */
export function toGemini(messages){
 const system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n');
 const contents=messages.filter(m=>m.role!=='system').map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:String(m.content)}]}));
 return {...(system?{systemInstruction:{parts:[{text:system}]}}:{}),contents};
}
function errorFor(status,body){
 const message=String(body?.error?.message||''),code=String(body?.error?.status||'');
 if(/api key/i.test(message)&&(status===400||status===403))return new GeminiError('Gemini rejected your API key. Check it in Settings → Connections.','key');
 if(status===403)return new GeminiError('This Gemini key isn’t allowed to use the Gemini API. In Google AI Studio, restrict it to the Gemini API, then try again.','key');
 if(status===429||code==='RESOURCE_EXHAUSTED')return new GeminiError('Your Gemini free allowance is used up for now. Try again later, or switch to RemoNook AI in Settings → AI apps.','quota');
 if(status===404)return new GeminiError('This Gemini model isn’t available to your key.','model');
 if(status>=500)return new GeminiError('Gemini is busy. Try again in a moment.','busy');
 return new GeminiError(message?`Gemini: ${message.slice(0,200)}`:'Gemini could not complete the request.','invalid');
}
/**
 * One generateContent call. `request` holds systemInstruction/contents; returns the reply text.
 * Tries the next model when the first isn't available to this key.
 */
export async function geminiText(key,request,{json=false,maxTokens=2048,signal,fetcher=fetch,models=GEMINI_MODELS}={}){
 if(!key)throw new GeminiError('Add your Gemini API key in Settings → Connections.','key');
 let last;
 for(const model of models){
  const body={...request,generationConfig:{temperature:.2,maxOutputTokens:maxTokens,...(json?{responseMimeType:'application/json'}:{})}};
  let r;try{r=await fetcher(API+'models/'+model+':generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)});}
  catch(e){if(e?.name==='AbortError')throw e;throw new GeminiError('Could not reach Gemini. Check your connection.','busy');}
  const data=await r.json().catch(()=>({}));
  if(!r.ok){last=errorFor(r.status,data);if(last.code==='model')continue;throw last;}
  if(data?.promptFeedback?.blockReason)throw new GeminiError('Gemini declined this request. Try different wording or notes.','blocked');
  const c=data?.candidates?.[0];
  if(c?.finishReason==='SAFETY'||c?.finishReason==='PROHIBITED_CONTENT')throw new GeminiError('Gemini declined this request. Try different wording or notes.','blocked');
  if(c?.finishReason==='MAX_TOKENS')throw new GeminiError('Gemini’s answer was cut short. Try a smaller selection.','invalid');
  const text=(c?.content?.parts||[]).map(p=>typeof p.text==='string'?p.text:'').join('');
  if(!text.trim())throw new GeminiError('Gemini returned an empty answer. Try again.','invalid');
  return text;
 }
 throw last||new GeminiError('No Gemini model is available to your key.','model');
}
const parseJson=text=>{try{return JSON.parse(String(text).trim().replace(/^```(?:json)?\s*|\s*```$/g,''));}catch{throw new GeminiError('Gemini’s answer was not in the expected format. Try again.','invalid');}};

/** AI Assist (general mode): same prompt and checks as RemoNook AI. Returns the validated result. */
export async function geminiAssist(key,input,opts={}){
 const {messages,structured}=aiMessages(input,[]);
 const text=await geminiText(key,toGemini(messages),{...opts,json:structured});
 return validateAiResult(input.operation,structured?parseJson(text):{text:text.trim(),supported:true,citations:[]},[]);
}
/** Spoken-answer grading. */
export async function geminiGrade(key,input,opts={}){
 const {messages}=gradePrompt(input);
 return validateGrade(parseJson(await geminiText(key,toGemini(messages),{...opts,json:true,maxTokens:300})),input.points.length);
}
/** Photo to notes or flashcards from a JPEG/PNG/WebP image (base64 data without the data: prefix). */
export async function geminiPhoto(key,mode,mimeType,base64,opts={}){
 const text=await geminiText(key,{contents:[{role:'user',parts:[{text:photoPrompt(mode)},{inlineData:{mimeType,data:base64}}]}]},{...opts,maxTokens:1600});
 try{return validatePhotoResult(mode,text);}catch(e){throw new GeminiError(e.message,'invalid');}
}
/**
 * A public YouTube video, watched by Gemini. Returns Markdown: a short overview, then key points as
 * nested bullets (with mm:ss times where useful). Free tier: up to 8 hours of video a day.
 */
export async function geminiYoutube(key,url,{title='',...opts}={}){
 const prompt=`Summarize this YouTube video${title?` ("${title.slice(0,200)}")`:''} for study notes. Return Markdown only: one short overview sentence, then the key points as a bulleted list (use nested bullets for details, at most 3 levels and 40 bullets). Start a point with its time as mm:ss when it marks a distinct section. No headings, no preamble. Use the video's language.`;
 const text=await geminiText(key,{contents:[{role:'user',parts:[{fileData:{fileUri:url}},{text:prompt}]}]},{...opts,maxTokens:3000});
 return text.trim().replace(/^```(?:markdown|md)?\s*|\s*```$/g,'');
}
/** Largest recording sent inline to Gemini (the request limit is 20 MB including base64). */
export const GEMINI_AUDIO_BYTES=14*1024*1024;
/**
 * Transcribes a meeting recording (base64 audio without the data: prefix). Returns plain text with a
 * [mm:ss] mark at the start of each paragraph. Free tier: long audio is fine within the daily allowance.
 */
export async function geminiTranscribe(key,mimeType,base64,opts={}){
 const prompt='Transcribe this meeting recording verbatim in its original language. Start a new paragraph whenever the speaker changes or about every 30 seconds, and begin each paragraph with its start time as [mm:ss] (or [h:mm:ss]). If speakers can be told apart and names are said, put "Name: " after the time. No summary, headings or commentary. If there is no speech, return an empty reply.';
 const text=await geminiText(key,{contents:[{role:'user',parts:[{inlineData:{mimeType:mimeType.split(';')[0],data:base64}},{text:prompt}]}]},{...opts,maxTokens:60000});
 return text.trim().replace(/^```(?:text)?\s*|\s*```$/g,'');
}
/** Meeting summary from a transcript: same prompt and checks as RemoNook AI. */
export async function geminiMeeting(key,transcript,meta={},opts={}){
 const text=await geminiText(key,toGemini(meetingPrompt(transcript,meta)),{...opts,json:true,maxTokens:4000});
 try{return validateMeetingResult(text);}catch(e){throw new GeminiError(e.message,'invalid');}
}
/** AI fill for one batch of up to 10 items. Returns {[itemNumber]: {Field: value}}. */
export async function geminiTraits(key,input,opts={}){
 const text=await geminiText(key,toGemini(traitFillPrompt(input.kind,input.fields,input.items)),{...opts,json:true,maxTokens:3000});
 try{return validateTraitFill(text,input.fields,input.items.map((_,i)=>String(i+1)));}catch(e){throw new GeminiError(e.message,'invalid');}
}
/** Checks a key with a cheap model listing. */
export async function testGeminiKey(key,signal,fetcher=fetch){
 let r;try{r=await fetcher(API+'models?pageSize=1',{signal,headers:{'x-goog-api-key':key.trim()}});}catch{throw Error('Could not reach Gemini. Check your connection.');}
 if(!r.ok)throw errorFor(r.status,await r.json().catch(()=>({})));
}

/**
 * Adds a Gemini video summary under a note: one "Summary (Gemini)" bullet holding the Markdown as
 * bullets. URLs are dropped from the text so no extra players appear. Returns {doc, id}.
 */
export function insertVideoSummary(doc,noteId,markdown,{parseMarkdown,itemsToBullets,bullet,withNodes},make=()=>crypto.randomUUID()){
 const items=parseMarkdown(String(markdown).replace(/https?:\/\/\S+/g,'').slice(0,20000)).slice(0,120);
 if(!items.length)throw new GeminiError('Gemini returned an empty summary. Try again.','invalid');
 const kids=doc.tables.bullets.filter(n=>n.parentId===noteId),id=make();
 const head=bullet(id,{parentId:noteId,position:kids.reduce((m,n)=>Math.max(m,n.position),-1)+1,text:'Summary (Gemini)'});
 return {doc:withNodes(doc,[...doc.tables.bullets,head,...itemsToBullets(items,id,make,bullet)]),id};
}
