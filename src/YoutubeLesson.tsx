import {useContext,useEffect,useRef,useState} from 'react';
import {Play,Pause,ChevronDown,Camera,Paperclip,RotateCcw,RotateCw} from 'lucide-react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {noteTrait,setNoteTrait} from './traits-block.mjs';
import {YoutubeDetails} from './YoutubeDetails';
import {loadYoutubePlayer,prepareLessonScreenshot,type LessonPlayer} from './youtube-player';
import {captureLessonFrame,canCaptureLessonTab} from './youtube-screenshot';
import {bullet} from './domain.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {imageType,mediaLink} from './media.mjs';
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
        <Play size={15}/>{playerOpen?'Hide video':'Show video'}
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


export function YoutubeLessonPlayer({id,href}:{id:string;href:string}){
  const ctx=useContext(NoteMetadataContext);
  const player=useRef<HTMLDivElement>(null),fileInput=useRef<HTMLInputElement>(null);
  const lock=useRef(false),mounted=useRef<HTMLDivElement>(null), controller=useRef<LessonPlayer|null>(null);
  const [playback,setPlayback]=useState<{playing:boolean;rate:number;rates:number[]}|null>(null);
  const [controlsUnavailable,setControlsUnavailable]=useState(false);
  const embed=mediaLink(href)?.embed;
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  const supported=canCaptureLessonTab();
  const latestScope=useRef(ctx?.scope);latestScope.current=ctx?.scope;
  useEffect(()=>{
    const container=player.current;
    if(!container||!embed)return;
    const url=new URL(embed);
    url.searchParams.set('enablejsapi','1');
    if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);
    const frame=document.createElement('iframe');
    frame.src=url.href;
    frame.title='YouTube lesson video';
    frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-popups');
    frame.allow='autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.allowFullscreen=true;
    container.replaceChildren(frame);
    let live=true;
    let instance:LessonPlayer|undefined;
    const timeout=setTimeout(()=>{if(live&&!controller.current)setControlsUnavailable(true);},18000);
    const update=({target}:{target:LessonPlayer})=>{
      if(!live||!controller.current)return;
      const rate=target.getPlaybackRate()||1;
      const rates=target.getAvailablePlaybackRates()||[];
      setPlayback({playing:target.getPlayerState()===1,rate,rates:rates.length?rates:[rate]});
      setControlsUnavailable(false);
    };
    void loadYoutubePlayer().then(api=>{
      if(!live)return;
      instance=new api.Player(frame,{events:{
        onReady:event=>{if(live){controller.current=event.target;clearTimeout(timeout);update(event);}},
        onStateChange:update,onPlaybackRateChange:update,
        onError:()=>{if(live){controller.current=null;setPlayback(null);setControlsUnavailable(true);}},
      }});
    }).catch(()=>{if(live)setControlsUnavailable(true);});
    return ()=>{
      live=false;
      clearTimeout(timeout);
      controller.current=null;
      instance?.destroy();
      container.replaceChildren();
    };
  },[embed]);

  const togglePlayback=()=>{
    const api=controller.current;
    if(!api||lock.current)return;
    if(api.getPlayerState()===1)api.pauseVideo();else api.playVideo();
  };
  const skip=(seconds:number)=>{
    const api=controller.current;
    if(!api||lock.current)return;
    api.seekTo(Math.max(0,Math.min(api.getDuration()||Infinity,api.getCurrentTime()+seconds)),true);
  };
  const changeRate=(direction:number)=>{
    const api=controller.current;
    if(!api||lock.current)return;
    const rates=api.getAvailablePlaybackRates().slice().sort((a,b)=>a-b);
    const index=rates.indexOf(api.getPlaybackRate());
    const next=rates[index+direction];
    if(index>=0&&next)api.setPlaybackRate(next);
  };
  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if(!event.altKey||!event.shiftKey||event.metaKey||event.ctrlKey||event.isComposing||
        !controller.current||lock.current||document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]'))return;
      const pane=mounted.current?.closest('.note-pane');
      if(!pane?.classList.contains('is-active'))return;
      const action=({
        Space:togglePlayback,ArrowLeft:()=>skip(-10),ArrowRight:()=>skip(10),
        ArrowDown:()=>changeRate(-1),ArrowUp:()=>changeRate(1),
      } as Record<string,()=>void>)[event.code];
      if(!action)return;
      event.preventDefault();
      event.stopPropagation();
      action();
    };
    window.addEventListener('keydown',shortcut,true);
    return ()=>window.removeEventListener('keydown',shortcut,true);
  },[]);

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
    const api=controller.current;
    if(!frame||!api){setFailed(true);setMessage('Wait for the video player to load, then try again.');return;}
    if(![1,2].includes(api.getPlayerState())){setFailed(true);setMessage('Start the video before taking a screenshot.');return;}
    void run(()=>captureLessonFrame(frame,()=>prepareLessonScreenshot(api,()=>frame.isConnected&&controller.current===api)));
  };
  return <div className="youtube-video-pane" ref={mounted}>
    <div className="youtube-video-pane-bar"><span>Video</span><div>
      <button type="button" disabled={busy||!ctx?.saveAssets||ctx.disabled||(supported&&!playback)} onClick={capture}
        title={supported?'Share this tab to capture the player':'Attach a screenshot from this device'}>
        <Camera size={15}/>{supported?'Screenshot':'Add screenshot'}
      </button>
      {supported&&<button type="button" aria-label="Attach screenshot from device" disabled={busy||!ctx?.saveAssets||ctx.disabled} onClick={()=>fileInput.current?.click()}><Paperclip size={15}/></button>}
    </div></div>
    <input ref={fileInput} type="file" accept="image/*" aria-label="Choose screenshot" hidden onChange={event=>{
      const file=event.currentTarget.files?.[0];event.currentTarget.value='';
      if(file)void run(async()=>file);
    }}/>
    <div className="youtube-playback" role="group" aria-label="Lesson playback">
      <button type="button" disabled={busy||!playback} onClick={()=>skip(-10)} title="Back 10 seconds · Alt+Shift+Left" aria-label="Back 10 seconds" aria-keyshortcuts="Alt+Shift+ArrowLeft"><RotateCcw size={15}/>10s</button>
      <button type="button" disabled={busy||!playback} onClick={togglePlayback} title="Play or pause · Alt+Shift+Space" aria-keyshortcuts="Alt+Shift+Space">
        {playback?.playing?<Pause size={15}/>:<Play size={15}/>} {playback?.playing?'Pause':'Play'}
      </button>
      <button type="button" disabled={busy||!playback} onClick={()=>skip(10)} title="Forward 10 seconds · Alt+Shift+Right" aria-label="Forward 10 seconds" aria-keyshortcuts="Alt+Shift+ArrowRight">10s<RotateCw size={15}/></button>
      <select aria-label="Playback speed" title="Playback speed · Alt+Shift+Up or Down" aria-keyshortcuts="Alt+Shift+ArrowUp Alt+Shift+ArrowDown" disabled={busy||!playback} value={playback?.rate||1}
        onChange={event=>controller.current?.setPlaybackRate(Number(event.target.value))}>
        {(playback?.rates||[1]).map(rate=><option key={rate} value={rate}>{rate}×</option>)}
      </select>
      <details className="youtube-shortcuts"><summary>Shortcuts</summary>
        <p><kbd>Alt</kbd> <kbd>Shift</kbd> + <kbd>Space</kbd> to play or pause, <kbd>←</kbd> <kbd>→</kbd> to skip, <kbd>↑</kbd> <kbd>↓</kbd> to change speed.</p>
      </details>
    </div>
    {controlsUnavailable&&<p role="status">Use the controls in the YouTube player. You can attach a screenshot from your device.</p>}
    <div className="media-embed media-youtube">
      <div ref={player} className="youtube-lesson-frame"/>
      <a className="embed-source" href={href} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
      <YoutubeDetails href={href} nodeId={id}/>
    </div>
    {busy&&<p role="status">Preparing screenshot…</p>}
    {message&&<p role={failed?'alert':'status'}>{message}</p>}
  </div>;
}
