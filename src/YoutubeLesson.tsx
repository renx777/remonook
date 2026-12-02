import {useContext,useRef,useState} from 'react';
import {Play,ChevronDown,Camera,Paperclip} from 'lucide-react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {noteTrait,setNoteTrait} from './traits-block.mjs';
import {MediaContent} from './MediaContent';
import {captureLessonFrame,canCaptureLessonTab} from './youtube-screenshot';
import {bullet} from './domain.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {imageType} from './media.mjs';
import './youtube-course.css';

export function YoutubeLesson({id,playerOpen,onTogglePlayer,showTraits,onToggleTraits,hasTraits}:{
  id:string;playerOpen:boolean;onTogglePlayer:()=>void;showTraits:boolean;onToggleTraits:()=>void;hasTraits:boolean;
}) {
  const ctx=useContext(NoteMetadataContext);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  if (!ctx) return null;
  const status=String(noteTrait(ctx.doc,id,'Status')||'To watch');
  const channel=noteTrait(ctx.doc,id,'Channel');
  const length=noteTrait(ctx.doc,id,'Length');
  const changeStatus=async(value:string)=>{
    if (!ctx.save||ctx.disabled||saving) return;
    setSaving(true);
    setError('');
    try { await ctx.save(doc=>setNoteTrait(doc,id,'Status',value)); }
    catch(error) { setError((error as Error).message); }
    finally { setSaving(false); }
  };
  return <section className="youtube-lesson" aria-label="YouTube lesson">
    <div className="youtube-lesson-actions">
      <button type="button" className="youtube-watch" aria-expanded={playerOpen} onClick={onTogglePlayer}>
        <Play size={15}/>{playerOpen?'Hide video':'Watch & take notes'}
      </button>
      <span className="youtube-lesson-meta">{[channel,length].filter(Boolean).join(' · ')}</span>
      <select aria-label="Lesson status" value={status} disabled={!ctx.save||ctx.disabled||saving} onChange={event=>void changeStatus(event.target.value)}>
        {!['To watch','Watching','Watched'].includes(status)&&<option>{status}</option>}
        <option>To watch</option><option>Watching</option><option>Watched</option>
      </select>
      {hasTraits&&<button type="button" className="youtube-traits-toggle" aria-expanded={showTraits} onClick={onToggleTraits}>
        Traits <ChevronDown size={13}/>
      </button>}
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}


export function YoutubeLessonPlayer({id,href,assets}:{id:string;href:string;assets:Map<string,Blob>}){
  const ctx=useContext(NoteMetadataContext);
  const player=useRef<HTMLDivElement>(null),fileInput=useRef<HTMLInputElement>(null);
  const lock=useRef(false),mounted=useRef<HTMLDivElement>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  const supported=canCaptureLessonTab();
  const latestScope=useRef(ctx?.scope);latestScope.current=ctx?.scope;
  const save=async(file:File)=>{
    const mimeType=imageType(file.name,file.type);
    if(!mimeType||file.size>2*1024*1024)throw Error('Choose a supported image up to 2 MB.');
    const saveAssets=ctx?.saveAssets;
    if(!mounted.current||!saveAssets||ctx.disabled||latestScope.current!==ctx.scope)throw Error('Reopen this lesson to add the screenshot.');
    const mediaId=crypto.randomUUID(),childId=crypto.randomUUID(),fileName=mediaId+'.'+(mimeType==='image/jpeg'?'jpg':mimeType.split('/')[1]);
    await saveAssets(doc=>{
      const idx=snapshotIndex(doc.tables.bullets);
      if(!idx.byId.has(id)||String(noteTrait(doc,id,'YouTube')||'')!==href)throw Error('The video or its note changed. Reopen the lesson to save a screenshot.');
      const position=(idx.children.get(id)||[]).reduce((at:number,node:{position:number})=>Math.max(at,node.position+1),0);
      const child=bullet(childId,{parentId:id,position,text:'Video screenshot'});
      const media={id:mediaId,bulletId:childId,fileName,mimeType,sourceUrl:href,credit:file.name,licenseUrl:''};
      return {...doc,tables:{...doc.tables,bullets:[...doc.tables.bullets,child],media:[...doc.tables.media,media]}};
    },()=>new Map([['media/'+fileName,file]]));
  };
  const run=async(getFile:()=>Promise<File>)=>{
    if(lock.current)return;
    lock.current=true;
    setBusy(true);setMessage('');setFailed(false);
    try{await save(await getFile());setMessage('Screenshot added to notes.');}
    catch(error){setFailed(true);setMessage((error as Error).name==='NotAllowedError'?'Tab sharing was cancelled.':(error as Error).message);}
    finally{lock.current=false;setBusy(false);}
  };
  const capture=()=>{
    if(!supported){fileInput.current?.click();return;}
    const frame=player.current?.querySelector('iframe');
    if(frame)void run(()=>captureLessonFrame(frame));
    else{setFailed(true);setMessage('Wait for the video player to load, then try again.');}
  };
  return <div className="youtube-video-pane" ref={mounted}>
    <div className="youtube-video-pane-bar"><span>Video</span><div>
      <button type="button" disabled={busy||!ctx?.saveAssets||ctx.disabled} onClick={capture}
        title={supported?'Share this tab to capture the player':'Attach a screenshot from this device'}>
        <Camera size={15}/>{supported?'Screenshot':'Add screenshot'}
      </button>
      {supported&&<button type="button" aria-label="Attach screenshot from device" disabled={busy||!ctx?.saveAssets||ctx.disabled} onClick={()=>fileInput.current?.click()}><Paperclip size={15}/></button>}
    </div></div>
    <input ref={fileInput} type="file" accept="image/*" aria-label="Choose screenshot" hidden onChange={event=>{
      const file=event.currentTarget.files?.[0];event.currentTarget.value='';
      if(file)void run(async()=>file);
    }}/>
    <div ref={player}><MediaContent key={href} nodeId={id} text={href} media={[]} assets={assets}/></div>
    {message&&<p role={failed?'alert':'status'}>{message}</p>}
  </div>;
}
