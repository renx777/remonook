import {accountLocalKey} from './data-store';
import {useContext,useEffect,useRef,useState} from 'react';
import {Play,Pause,ChevronDown,Camera,Paperclip,RotateCcw,RotateCw,Keyboard,ScreenShareOff,Clock,ChevronLeft,ChevronRight} from 'lucide-react';
import {NoteMetadataContext} from './NoteMetadataContext';
import {noteTrait,setNoteTrait} from './traits-block.mjs';
import {YoutubeDetails} from './YoutubeDetails';
import {appleYoutubeFrame,connectAppleYoutubeFrame} from './apple-youtube';
import {loadYoutubePlayer,prepareLessonScreenshot,type LessonPlayer,type PlayerHandlers} from './youtube-player';
import {createLessonCapture,canCaptureLessonTab} from './youtube-screenshot';
import {canCaptureNativeLesson,captureNativeLesson} from './native-lesson-capture';
import {isApp} from './desktop';
import {formatLength,youtubeRef} from './youtube.mjs';
import {bullet} from './domain.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {imageType,mediaLink} from './media.mjs';
import './youtube-course.css';

type LessonNavigation = {previous:{id:string;text:string}|null;next:{id:string;text:string}|null;position:number;total:number};

export function YoutubeLesson({id,playerOpen,onTogglePlayer,showTraits,onToggleTraits,hasTraits,neighbors,onOpen}:{
  neighbors:LessonNavigation|null;onOpen:(id:string)=>void;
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
      {neighbors&&neighbors.total>1&&<nav className="youtube-lesson-navigation" aria-label="Playlist lessons">
        <button type="button" disabled={!neighbors.previous} onClick={()=>neighbors.previous&&onOpen(neighbors.previous.id)}
          aria-label="Previous lesson" title={neighbors.previous?.text}><ChevronLeft size={16} aria-hidden="true"/></button>
        <span>{neighbors.position} of {neighbors.total}</span>
        <button type="button" disabled={!neighbors.next} onClick={()=>neighbors.next&&onOpen(neighbors.next.id)}
          aria-label="Next lesson" title={neighbors.next?.text}><ChevronRight size={16} aria-hidden="true"/></button>
      </nav>}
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
  const [sharing,setSharing]=useState(false);
  const captureSession=useRef<ReturnType<typeof createLessonCapture>|null>(null);
  const lastPlaybackChange=useRef(0),lastPlayerInteraction=useRef(0),wasPlaying=useRef(false);
  useEffect(()=>{
    const session=createLessonCapture(setSharing);
    captureSession.current=session;
    return ()=>{captureSession.current=null;session.stop();};
  },[ctx?.scope]);
  const embed=mediaLink(href)?.embed;
  const positionKey=accountLocalKey('lesson-resume:'+id+':'+embed);
  const [resumeAt,setResumeAt]=useState(0);
  useEffect(()=>{
    let saved=0;
    try{saved=Number(window.localStorage.getItem(positionKey))}catch{}
    setResumeAt(Number.isFinite(saved)&&saved>=5?saved:0);
    const checkpoint=()=>{
      const player=controller.current;
      if(!player)return;
      try{
        const state=player.getPlayerState();
        if(![0,1,2].includes(state))return;
        const seconds=Math.floor(player.getCurrentTime()),duration=player.getDuration();
        if(state===0||duration>0&&seconds>=duration-3)window.localStorage.removeItem(positionKey);
        else if(seconds>=5)window.localStorage.setItem(positionKey,String(seconds));
      }catch{}
    };
    const timer=setInterval(checkpoint,5000);
    window.addEventListener('pagehide',checkpoint);
    return ()=>{checkpoint();clearInterval(timer);window.removeEventListener('pagehide',checkpoint)};
  },[positionKey]);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
  useEffect(()=>{
    if(busy||failed||!message)return;
    const timeout=setTimeout(()=>setMessage(''),3500);
    return ()=>clearTimeout(timeout);
  },[busy,failed,message]);
  const nativeCapture=canCaptureNativeLesson();
  const tabCapture=!isApp()&&canCaptureLessonTab();
  const supported=nativeCapture||tabCapture;
  const [timestampFallback,setTimestampFallback]=useState<number|null>(null);
  const latestScope=useRef(ctx?.scope);latestScope.current=ctx?.scope;
  useEffect(()=>{
    const container=player.current;
    if(!container||!embed)return;
    setTimestampFallback(null);
    const hosted=appleYoutubeFrame(embed,true);
    const url=new URL(embed);
    url.searchParams.set('enablejsapi','1');
    url.searchParams.set('playsinline','1');
    if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);
    const frame=document.createElement('iframe');
    frame.src=(hosted||url).href;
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
      const playing=target.getPlayerState()===1;
      if(playing!==wasPlaying.current)lastPlaybackChange.current=performance.now();
      if(playing)setResumeAt(0);
      wasPlaying.current=playing;
      setPlayback({playing,rate,rates:rates.length?rates:[rate]});
      setControlsUnavailable(false);
    };
    const events:PlayerHandlers={
      onReady:event=>{if(live){controller.current=event.target;clearTimeout(timeout);update(event);}},
      onStateChange:update,onPlaybackRateChange:update,
      onError:()=>{if(live){controller.current=null;setPlayback(null);setControlsUnavailable(true);captureSession.current?.stop();}},
    };
    if(hosted)instance=connectAppleYoutubeFrame(frame,hosted,events);
    else void loadYoutubePlayer().then(api=>{
      if(live)instance=new api.Player(frame,{events});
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
    lastPlayerInteraction.current=performance.now();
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

  const save=async(file:File|null,seconds?:number)=>{
    const mimeType=file?imageType(file.name,file.type):'';
    if(file&&(!mimeType||file.size>2*1024*1024))throw Error('Choose a supported image up to 2 MB.');
    const saveAssets=ctx?.saveAssets;
    if(!mounted.current||!ctx||ctx.disabled||latestScope.current!==ctx.scope||(file?!saveAssets:!ctx.save))throw Error('Reopen this lesson to add the screenshot.');
    const mediaId=crypto.randomUUID(),childId=crypto.randomUUID(),fileName=mediaId+'.'+(mimeType==='image/jpeg'?'jpg':mimeType.split('/')[1]);
    const edit:Parameters<NonNullable<typeof saveAssets>>[0]=doc=>{
      const idx=snapshotIndex(doc.tables.bullets);
      if(!idx.byId.has(id)||String(noteTrait(doc,id,'YouTube')||'')!==href)throw Error('The video or its note changed. Reopen the lesson to save a screenshot.');
      const position=(idx.children.get(id)||[]).reduce((at:number,node:{position:number})=>Math.max(at,node.position+1),0);
      const timestamp=seconds===undefined?'':formatLength(seconds)||'0:00';
      const child=bullet(childId,{parentId:id,position,text:file?'Video screenshot':'Video timestamp · '+timestamp});
      const tables={...doc.tables,bullets:[...doc.tables.bullets,child]};
      if(!file)return {...doc,tables};
      const source=new URL(href);
      if(seconds!==undefined){source.searchParams.delete('start');source.searchParams.set('t',String(seconds));}
      const media={id:mediaId,bulletId:childId,fileName,mimeType,sourceUrl:source.href,credit:file.name,licenseUrl:''};
      return {...doc,tables:{...tables,media:[...doc.tables.media,media]}};
    };
    if(file)await saveAssets!(edit,()=>new Map([['media/'+fileName,file]]));
    else await ctx.save!(edit);
  };
  const run=async(getFile:(()=>Promise<File>)|null,timestamp?:()=>number)=>{
    if(lock.current)return;
    lock.current=true;
    setBusy(true);setMessage('');setFailed(false);setTimestampFallback(null);
    try{
      let file:File|null=null;
      if(getFile){
        try{file=await getFile();}
        catch(error){
          if(mounted.current&&timestamp)setTimestampFallback(timestamp());
          throw error;
        }
      }
      await save(file,timestamp?.());
      setMessage(file?'Screenshot added to notes.':'Timestamp added to notes.');
    }
    catch(error){setFailed(true);setMessage((error as Error).name==='NotAllowedError'?'Tab sharing was cancelled.':error instanceof Error?error.message:'The app could not complete this action.');}
    finally{lock.current=false;setBusy(false);}
  };
  const capture=()=>{
    const frame=player.current?.querySelector('iframe');
    const api=controller.current;
    if(!frame||!api){setFailed(true);setMessage('Wait for the video player to load, then try again.');return;}
    if(![1,2].includes(api.getPlayerState())){setFailed(true);setMessage('Start the video before taking a screenshot.');return;}
    const time=()=>Math.max(0,Math.floor(api.getCurrentTime()||0));
    const playing=api.getPlayerState()===1;
    let timestamp=time();
    const active=()=>frame.isConnected&&controller.current===api;
    const prepare=()=>prepareLessonScreenshot(api,active,
      Math.max(lastPlaybackChange.current,lastPlayerInteraction.current));
    if(nativeCapture){
      void run(async()=>{
        const restore=await prepare();
        try {
          if(playing)timestamp=time();
          return await captureNativeLesson(frame,active);
        }
        finally {restore();}
      },()=>timestamp);
    }else{
      const session=captureSession.current;
      if(session)void run(()=>session.capture(frame,prepare));
    }
  };
  useEffect(()=>{
    const workspace=mounted.current?.closest('.youtube-study-workspace');
    if(!workspace)return;
    const seek=(event:Event)=>{
      const click=event as MouseEvent;
      if(click.button||click.metaKey||click.ctrlKey||click.shiftKey||click.altKey||lock.current)return;
      const link=(click.target as HTMLElement)?.closest<HTMLAnchorElement>('a[data-lesson-timestamp]');
      const api=controller.current;
      const timestamp=youtubeRef(link?.href||'');
      if(!api||!timestamp?.video||timestamp.video!==youtubeRef(href)?.video)return;
      click.preventDefault();
      click.stopPropagation();
      lastPlayerInteraction.current=performance.now();
      api.seekTo(timestamp.start,true);
    };
    workspace.addEventListener('click',seek,true);
    return ()=>workspace.removeEventListener('click',seek,true);
  },[href]);
  const playbackLabel=playback?.playing?'Pause':'Play';
  const canSave=!!ctx?.saveAssets&&!ctx.disabled;
  return <>
    <div className="youtube-video-pane" ref={mounted}>
      <div className="media-embed media-youtube">
        <div ref={player} className="youtube-lesson-frame"
          onPointerLeave={()=>{lastPlayerInteraction.current=performance.now();}}/>
        <a className="embed-source" href={href} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
        {!!resumeAt&&playback&&<button className="dash-resume-video" onClick={()=>{controller.current?.seekTo(resumeAt,true);controller.current?.playVideo();setResumeAt(0)}}>Resume at {formatLength(resumeAt)}</button>}
        <YoutubeDetails href={href} nodeId={id}/>
      </div>
    </div>
    <footer className="youtube-notes-dock">
      {(busy||message||controlsUnavailable)&&<div className="youtube-dock-status" role={failed?'alert':'status'}>
        {busy?'Preparing screenshot…':message||'Use the controls in the YouTube player.'}
      </div>}
      <div className="youtube-playback" role="group" aria-label="Lesson playback"
        onMouseDown={event=>{
          if((event.target as Element).closest('button')&&document.activeElement?.closest('.tiptap'))event.preventDefault();
        }}>
        <div className="youtube-dock-group">
          <button type="button" disabled={busy||!playback} onClick={()=>skip(-10)} title="Back 10 seconds · Alt+Shift+Left" aria-label="Back 10 seconds" aria-keyshortcuts="Alt+Shift+ArrowLeft"><RotateCcw size={16}/><small>10</small></button>
          <button type="button" className="youtube-dock-play" disabled={busy||!playback} onClick={togglePlayback}
            title={playbackLabel+' · Alt+Shift+Space'} aria-label={playbackLabel} aria-keyshortcuts="Alt+Shift+Space">
            {playback?.playing?<Pause size={16}/>:<Play size={16}/>}
          </button>
          <button type="button" disabled={busy||!playback} onClick={()=>skip(10)} title="Forward 10 seconds · Alt+Shift+Right" aria-label="Forward 10 seconds" aria-keyshortcuts="Alt+Shift+ArrowRight"><RotateCw size={16}/><small>10</small></button>
          <select aria-label="Playback speed" title="Playback speed · Alt+Shift+Up or Down" aria-keyshortcuts="Alt+Shift+ArrowUp Alt+Shift+ArrowDown" disabled={busy||!playback} value={playback?.rate||1}
            onChange={event=>controller.current?.setPlaybackRate(Number(event.target.value))}>
            {(playback?.rates||[1]).map(rate=><option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </div>
        <div className="youtube-dock-group youtube-dock-capture">
          {supported&&<button type="button" aria-label="Screenshot" disabled={busy||!canSave||!playback} onClick={capture}
            title={nativeCapture||sharing?'Save video screenshot':'Allow this tab once to take screenshots in this lesson'}>
            <Camera size={17}/>
          </button>}
          <button type="button" aria-label="Attach screenshot from device" title="Attach screenshot from device" disabled={busy||!canSave}
            onClick={()=>fileInput.current?.click()}><Paperclip size={16}/></button>
          {(timestampFallback!==null||!supported)&&<button type="button" aria-label="Add timestamp" title="Add timestamp"
            disabled={busy||!ctx?.save||ctx.disabled||(!playback&&timestampFallback===null)}
            onClick={()=>void run(null,()=>timestampFallback??Math.max(0,Math.floor(controller.current?.getCurrentTime()||0)))}><Clock size={17}/></button>}
          {tabCapture&&<button type="button" className="youtube-dock-sharing" data-active={sharing} disabled={!sharing} aria-label="Stop tab sharing" title="Stop tab sharing"
            onClick={()=>{captureSession.current?.stop();setMessage('Tab sharing stopped.');setFailed(false);}}><ScreenShareOff size={17}/></button>}
        </div>
        <details className="youtube-shortcuts"><summary title="Playback shortcuts" aria-label="Playback shortcuts"><Keyboard size={17}/></summary>
          <p><kbd>Alt</kbd> <kbd>Shift</kbd> + <kbd>Space</kbd> to play or pause, <kbd>←</kbd> <kbd>→</kbd> to skip, <kbd>↑</kbd> <kbd>↓</kbd> to change speed.</p>
        </details>
      </div>
      <input ref={fileInput} type="file" accept="image/*" aria-label="Choose screenshot" hidden onChange={event=>{
        const file=event.currentTarget.files?.[0];event.currentTarget.value='';
        if(file)void run(async()=>file);
      }}/>
    </footer>
  </>;
}
