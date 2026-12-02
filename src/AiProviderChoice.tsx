import {useEffect,useState} from 'react';
import type {User} from 'firebase/auth';
import {aiRequest} from './ai-client';
import {confirmAction} from './confirm-action';
import {useAiProvider,setAiProvider,KADO_DISCLOSURE,GEMINI_DISCLOSURE,type AiProvider} from './ai-provider';
import {movieKey,useMovieKeys} from './movie-keys';

/** Settings → AI apps: which AI answers (RemoNook AI, Kado, or the person's own Gemini key). */
export function AiProviderChoice({user}:{user:User|null}){
  useMovieKeys();const gemini=!!movieKey('gemini');
  const provider=useAiProvider(),[kado,setKado]=useState<{available:boolean;remaining?:number}|null>(null);
  useEffect(()=>{if(!user)return;const c=new AbortController();aiRequest(user,'status',null,c.signal).then((s:any)=>setKado(s?.kado||{available:false})).catch(()=>setKado({available:false}));return ()=>c.abort();},[user?.uid]);
  if(!user)return null;
  const choose=async(value:AiProvider)=>{if(value===provider)return;
    if(value==='kado'&&!await confirmAction({title:'Use Kado for structured AI answers?',message:KADO_DISCLOSURE,confirm:'Use Kado'}))return;
    if(value==='gemini'&&!await confirmAction({title:'Use your Gemini key?',message:GEMINI_DISCLOSURE,confirm:'Use Gemini'}))return;setAiProvider(value);};
  return <fieldset className="ai-provider-choice">
    <legend>Which AI answers</legend>
    <label className="ai-apps-access"><input type="radio" name="ai-provider" checked={provider==='remonook'} onChange={()=>void choose('remonook')}/><span><strong>RemoNook AI</strong><small>The default, for everything.</small></span></label>
    <label className="ai-apps-access"><input type="radio" name="ai-provider" checked={provider==='kado'} disabled={!kado?.available} onChange={()=>void choose('kado')}/><span><strong>Kado (free, ad-supported)</strong><small>DeepSeek through Kado, used for flashcards, MCQs, lists, outlines, mind maps, diagrams and grading. Answers with sponsored content are discarded, and RemoNook AI answers instead.{kado?.available&&typeof kado.remaining==='number'?` ${kado.remaining} left today.`:''}{!kado?.available?' Not available on this server right now.':''}</small></span></label>
    <label className="ai-apps-access"><input type="radio" name="ai-provider" checked={provider==='gemini'} disabled={!gemini} onChange={()=>void choose('gemini')}/><span><strong>Gemini (your own key)</strong><small>AI Assist answers and study cards, photo to notes, grading and YouTube summaries, sent from this device straight to Google.{gemini?'':' Add your free key in Settings → Connections first.'}</small></span></label>
  </fieldset>;
}
