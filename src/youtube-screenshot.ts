type CaptureTrack = MediaStreamTrack & {getCaptureHandle?:()=>{handle:string}|null};
type TabMediaDevices = MediaDevices & {
  setCaptureHandleConfig?:(config:{handle:string;permittedOrigins:string[]})=>void;
};

let capturingTab=false;

export function canCaptureLessonTab() {
  const devices=navigator.mediaDevices as TabMediaDevices|undefined;
  return typeof devices?.getDisplayMedia==='function' && typeof devices.setCaptureHandleConfig==='function';
}

export async function captureLessonFrame(frame:HTMLElement,prepare:()=>Promise<()=>void>):Promise<File> {
  const devices=navigator.mediaDevices as TabMediaDevices;
  if(!canCaptureLessonTab())throw Error('Capture a screenshot with your device, then attach the image.');
  if(capturingTab)throw Error('Finish the current screenshot before starting another.');
  const handle=crypto.randomUUID();
  let stream:MediaStream|undefined;
  let restorePlayback:(()=>void)|undefined;
  const preview=document.createElement('video');
  let timeout:ReturnType<typeof setTimeout>|undefined;
  capturingTab=true;
  try{
    devices.setCaptureHandleConfig!({handle,permittedOrigins:[location.origin]});
    const options={video:{displaySurface:'browser',cursor:'never'},audio:false,preferCurrentTab:true,selfBrowserSurface:'include'};
    stream=await devices.getDisplayMedia(options);
    const track=stream.getVideoTracks()[0] as CaptureTrack|undefined;
    if(track?.getCaptureHandle?.()?.handle!==handle)throw Error('Choose this RemoNook tab to capture the video.');
    preview.muted=true;
    preview.playsInline=true;
    preview.srcObject=stream;
    await Promise.race([
      preview.play(),
      new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('The shared tab did not produce an image.')),5000);}),
    ]);
    if(!frame.isConnected)throw Error('Reopen the lesson to capture the video.');
    restorePlayback=await prepare();
    if(!frame.isConnected)throw Error('Reopen the lesson to capture the video.');
    const rect=frame.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;
    const pane=frame.closest('.youtube-video-pane')?.getBoundingClientRect();
    if(rect.left<0||rect.top<Math.max(0,pane?.top||0)||rect.right>width+1||
      rect.bottom>Math.min(height,pane?.bottom||height)+1||!rect.width||!rect.height)
      throw Error('Bring the full player into view before taking a screenshot.');
    const canvas=document.createElement('canvas'),scale=Math.min(1,1280/rect.width);
    canvas.width=Math.round(rect.width*scale);
    canvas.height=Math.round(rect.height*scale);
    const ctx=canvas.getContext('2d');
    if(!ctx||!preview.videoWidth||!preview.videoHeight)throw Error('The browser could not capture this frame.');
    const scaleX=preview.videoWidth/width,scaleY=preview.videoHeight/height;
    ctx.drawImage(preview,rect.left*scaleX,rect.top*scaleY,rect.width*scaleX,rect.height*scaleY,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
    if(!blob||blob.type!=='image/jpeg')throw Error('The screenshot could not be created.');
    return new File([blob],'Video screenshot.jpg',{type:blob.type});
  }finally{
    if(timeout!==undefined)clearTimeout(timeout);
    preview.pause();
    preview.srcObject=null;
    stream?.getTracks().forEach(track=>track.stop());
    capturingTab=false;
    devices.setCaptureHandleConfig!({handle:'',permittedOrigins:[]});
    if(frame.isConnected)restorePlayback?.();
  }
}
