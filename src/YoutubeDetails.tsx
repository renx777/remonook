import {useContext,useEffect,useState} from 'react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {youtubeRef,youtubeReady,youtubeVideo,videoRecordToLookup,videoLink,chaptersFrom,formatLength} from './youtube.mjs';
import {sourceById,planTraits,defaultFieldIds,addChapters,importPlaylist} from './lookup-sources.mjs';
import {setNoteTrait} from './traits-block.mjs';
import './youtube.css';
import {useAiProvider,geminiKeyInUse} from './ai-provider';
import {geminiYoutube,insertVideoSummary} from './gemini.mjs';
import {parseMarkdown,itemsToBullets} from './ai-markdown.mjs';
import {bullet} from './domain.mjs';
import {withNodes} from './workspace-nodes.mjs';

type Video={id:string;title:string;channel:string;published:string;durationSeconds:number;description:string};

/**
 * Under a YouTube player: title · channel · length from RemoNook's server, and one-tap ways to keep
 * them as Traits (so the note joins collections, sorts and filters) or as chapter bullets.
 * Signed out, or when the server has no YouTube key, the player shows exactly as before.
 */
export function YoutubeDetails({href,nodeId}:{href:string;nodeId:string}){
  const ctx=useContext(NoteMetadataContext),ref=youtubeRef(href),signedIn=youtubeReady();
  useAiProvider();
  const [video,setVideo]=useState<Video|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{setVideo(null);if(!signedIn||!ref?.video)return;let live=true;youtubeVideo(ref.video).then((v:any)=>{if(live)setVideo(v as Video);}).catch(()=>{});return ()=>{live=false;};},[ref?.video,signedIn]);
  if(!signedIn||!ref)return null;
  const canSave=!!ctx?.save&&!ctx.disabled;
  const run=async(label:string,update:(doc:any)=>any,done:string)=>{setBusy(true);setStatus(label);try{await ctx!.save!(update);setStatus(done);}catch(e:any){setStatus(e.message);}finally{setBusy(false);setTimeout(()=>setStatus(''),3000);}};
  if(!ref.video&&ref.list)return <div className="youtube-details">
    <span className="youtube-meta">YouTube playlist</span>
    {canSave&&<button type="button" disabled={busy} onClick={async()=>{setBusy(true);setStatus('Loading the playlist…');try{const rec:any=await (sourceById('youtube-playlists') as any).details(ref.list,'');await ctx!.save!(d=>importPlaylist(d,nodeId,rec.playlist));setStatus(`Imported ${rec.videos} videos as a collection`);}catch(e:any){setStatus(e.message);}finally{setBusy(false);setTimeout(()=>setStatus(''),4000);}}}>Import as collection</button>}
    {status&&<small role="status">{status}</small>}
  </div>;
  if(!video)return null;
  const chapters=chaptersFrom(video.description),source:any=sourceById('youtube'),record=videoRecordToLookup(video);
  const pending=planTraits(ctx!.doc,nodeId,source,record,defaultFieldIds(source),false).length>0;
  const saveTraits=(d:any)=>{let next=d;for(const c of planTraits(d,nodeId,source,record,defaultFieldIds(source),false))next=setNoteTrait(next,nodeId,c.key,c.after);return source.afterCreate(next,nodeId,record);};
  return <div className="youtube-details">
    <span className="youtube-meta"><b>{video.title}</b>{[video.channel,formatLength(video.durationSeconds),video.published].filter(Boolean).map(x=><span key={x}> · {x}</span>)}</span>
    {canSave&&(pending?<button type="button" disabled={busy} onClick={()=>void run('Saving…',saveTraits,'Saved as Traits')}>Save as Traits</button>:<small className="youtube-saved">In Traits</small>)}
    {canSave&&chapters.length>0&&<button type="button" disabled={busy} onClick={()=>void run('Adding…',d=>addChapters(d,nodeId,chapters).doc,`Added ${chapters.length} chapters`)}>Add {chapters.length} chapters</button>}
    {canSave&&geminiKeyInUse()&&<button type="button" disabled={busy} title="Gemini watches this public video and adds a summary under this note" onClick={async()=>{const key=geminiKeyInUse();setBusy(true);setStatus('Gemini is watching the video…');try{const md=await geminiYoutube(key,videoLink(video.id),{title:video.title});await ctx!.save!(d=>insertVideoSummary(d,nodeId,md,{parseMarkdown,itemsToBullets,bullet,withNodes}).doc);setStatus('Summary added');}catch(e:any){setStatus(e.message);}finally{setBusy(false);setTimeout(()=>setStatus(''),4000);}}}>Summarize with Gemini</button>}
    {status&&<small role="status">{status}</small>}
    {chapters.length>0&&<details className="youtube-chapters"><summary>Chapters</summary><ol>{chapters.map(c=><li key={c.start}><a href={videoLink(video.id,c.start)} target="_blank" rel="noopener noreferrer">{c.stamp}</a> {c.title}</li>)}</ol></details>}
  </div>;
}
