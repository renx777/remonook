type CaptureTrack = MediaStreamTrack & {getCaptureHandle?:()=>{handle:string}|null};
type TabMediaDevices = MediaDevices & {
  setCaptureHandleConfig?:(config:{handle:string;permittedOrigins:string[]})=>void;
};
type FocusController = {setFocusBehavior:(behavior:'no-focus-change')=>void};

// One lesson per tab may hold an active share.
let stopActiveShare:(()=>void)|undefined;

export function canCaptureLessonTab() {
  const devices=navigator.mediaDevices as TabMediaDevices|undefined;
  return typeof devices?.getDisplayMedia==='function' && typeof devices.setCaptureHandleConfig==='function';
}

export function visibleFrame(frame:HTMLElement) {
  if(!frame.isConnected)throw Error('Reopen the lesson to capture the video.');
  const rect=frame.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;
  const pane=frame.closest('.youtube-video-pane')?.getBoundingClientRect();
  if(rect.left<Math.max(0,pane?.left||0)-1||rect.top<Math.max(0,pane?.top||0)-1||
    rect.right>Math.min(width,pane?.right||width)+1||rect.bottom>Math.min(height,pane?.bottom||height)+1||
    !rect.width||!rect.height)
    throw Error('Bring the full player into view before taking a screenshot.');
  return {rect,width,height};
}

export function createLessonCapture(onSharingChange:(sharing:boolean)=>void) {
  const devices=navigator.mediaDevices as TabMediaDevices|undefined;
  let stream:MediaStream|undefined;
  let preview:HTMLVideoElement|undefined;
  let generation=0;

  const stop=()=>{
    generation++;
    preview?.pause();
    if(preview)preview.srcObject=null;
    preview=undefined;
    stream?.getTracks().forEach(track=>track.stop());
    stream=undefined;
    if(stopActiveShare===stop){
      window.removeEventListener('pagehide',stop);
      stopActiveShare=undefined;
      try{devices?.setCaptureHandleConfig?.({handle:'',permittedOrigins:[]});}catch{/* The document may be closing. */}
    }
    onSharingChange(false);
  };

  const start=async()=>{
    if(stream?.getVideoTracks()[0]?.readyState==='live'&&preview)return;
    if(!devices||!canCaptureLessonTab())throw Error('Capture a screenshot with your device, then attach the image.');
    stopActiveShare?.();
    stopActiveShare=stop;
    window.addEventListener('pagehide',stop);
    const request=++generation,handle=crypto.randomUUID();
    let timeout:ReturnType<typeof setTimeout>|undefined;
    try{
      devices.setCaptureHandleConfig!({handle,permittedOrigins:[location.origin]});
      const Controller=(window as Window&{CaptureController?:new()=>FocusController}).CaptureController;
      const controller=Controller?new Controller():undefined;
      if(controller){
        try{controller.setFocusBehavior('no-focus-change');}catch{/* Browsers may manage focus themselves. */}
      }
      const options={video:{displaySurface:'browser',cursor:'never'},audio:false,preferCurrentTab:true,
        selfBrowserSurface:'include',...(controller?{controller}:{})};
      const selected=await devices.getDisplayMedia(options);
      if(generation!==request){
        selected.getTracks().forEach(track=>track.stop());
        throw Error('Tab sharing stopped.');
      }
      stream=selected;
      const track=stream.getVideoTracks()[0] as CaptureTrack|undefined;
      if(track?.getCaptureHandle?.()?.handle!==handle)throw Error('Choose this RemoNook tab to capture the video.');
      track.addEventListener('ended',()=>{if(generation===request)stop();},{once:true});
      const video=document.createElement('video');
      video.muted=true;
      video.playsInline=true;
      video.srcObject=stream;
      preview=video;
      await Promise.race([
        video.play(),
        new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('The shared tab did not produce an image.')),5000);}),
      ]);
      if(generation!==request||track.readyState!=='live')throw Error('Tab sharing stopped.');
      onSharingChange(true);
    }catch(error){
      if(generation===request)stop();
      throw error;
    }finally{
      if(timeout!==undefined)clearTimeout(timeout);
    }
  };

  const capture=async(frame:HTMLElement,prepare:()=>Promise<()=>void>):Promise<File>=>{
    visibleFrame(frame);
    await start();
    const request=generation,video=preview;
    const restore=await prepare();
    try{
      if(!video||generation!==request||stream?.getVideoTracks()[0]?.readyState!=='live')throw Error('Tab sharing stopped.');
      const {rect,width,height}=visibleFrame(frame);
      const canvas=document.createElement('canvas'),scale=Math.min(1,1280/rect.width);
      canvas.width=Math.round(rect.width*scale);
      canvas.height=Math.round(rect.height*scale);
      const ctx=canvas.getContext('2d');
      if(!ctx||!video.videoWidth||!video.videoHeight)throw Error('The browser could not capture this frame.');
      const scaleX=video.videoWidth/width,scaleY=video.videoHeight/height;
      ctx.drawImage(video,rect.left*scaleX,rect.top*scaleY,rect.width*scaleX,rect.height*scaleY,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
      if(generation!==request)throw Error('Tab sharing stopped.');
      if(!blob||blob.type!=='image/jpeg')throw Error('The screenshot could not be created.');
      return new File([blob],'Video screenshot.jpg',{type:blob.type});
    }finally{
      restore();
    }
  };
  return {capture,stop};
}
