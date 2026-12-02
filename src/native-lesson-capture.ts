import {desktopInvoke,isApp} from './desktop';
import {visibleFrame} from './youtube-screenshot';

type AndroidCapture = {
  postMessage(id:string):void;
  onmessage:((event:MessageEvent<string>)=>void)|null;
};

const androidBridge=()=>(window as Window&{remoLessonCapture?:AndroidCapture}).remoLessonCapture;
export const canCaptureNativeLesson=()=>isApp()&&
  (/Windows|Macintosh|iPad|iPhone|iPod/i.test(navigator.userAgent)||!!androidBridge());

async function androidSnapshot(bridge:AndroidCapture) {
  const id=crypto.randomUUID();
  const jpeg=await new Promise<string>((resolve,reject)=>{
    const finish=()=>{
      clearTimeout(timeout);
      bridge.onmessage=null;
    };
    const timeout=setTimeout(()=>{
      finish();
      reject(Error('The app did not receive a video frame.'));
    },4000);
    bridge.onmessage=event=>{
      let data:{id?:string;jpeg?:string};
      try {data=JSON.parse(event.data);} catch {return;}
      if(data.id!==id)return;
      finish();
      if(data.jpeg)resolve(data.jpeg);
      else reject(Error('The app could not capture this frame.'));
    };
    try {bridge.postMessage(id);}
    catch(error){finish();reject(error);}
  });
  const bytes=Uint8Array.from(atob(jpeg),character=>character.charCodeAt(0));
  return new Blob([bytes],{type:'image/jpeg'});
}

async function readSnapshot() {
  const bridge=androidBridge();
  if(bridge)return androidSnapshot(bridge);
  const data=await desktopInvoke<ArrayBuffer|number[]>('lesson_capture');
  return new Blob([Array.isArray(data)?Uint8Array.from(data):data],{type:'image/jpeg'});
}

export async function captureNativeLesson(frame:HTMLElement,isActive:()=>boolean) {
  const {rect,width,height}=visibleFrame(frame);
  if(document.visibilityState!=='visible'||(window.visualViewport?.scale??1)>1.01)
    throw Error('Bring the full player into view before taking a screenshot.');
  const blob=await readSnapshot();
  if(!isActive())throw Error('Reopen the lesson to capture the video.');
  const current=visibleFrame(frame);
  if(width!==current.width||height!==current.height||
    (['x','y','width','height'] as const).some(key=>Math.abs(rect[key]-current.rect[key])>2))
    throw Error('The player moved during capture. Try again.');
  const url=URL.createObjectURL(blob);
  const image=new Image();
  try {
    image.src=url;
    await image.decode();
    const xScale=image.naturalWidth/width,yScale=image.naturalHeight/height;
    if(Math.abs(xScale/yScale-1)>.06)throw Error('The app window changed during capture. Try again.');
    const scale=Math.min(xScale,1280/rect.width);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(rect.width*scale));
    canvas.height=Math.max(1,Math.round(rect.height*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw Error('The app could not crop this frame.');
    ctx.drawImage(image,rect.left*xScale,rect.top*yScale,rect.width*xScale,rect.height*yScale,0,0,canvas.width,canvas.height);
    // Some WebViews omit the video layer. Sample inside the image so a missing
    // layer does not silently become an empty attachment.
    const sample=document.createElement('canvas');
    sample.width=32;sample.height=18;
    const pixels=sample.getContext('2d')!;
    pixels.drawImage(canvas,canvas.width*.15,canvas.height*.15,canvas.width*.7,canvas.height*.7,0,0,32,18);
    const values=pixels.getImageData(0,0,32,18).data;
    if(!values.some((value,index)=>index%4!==3&&Math.abs(value-values[index%4])>12))
      throw Error('This device returned a blank video frame.');
    if(!isActive())throw Error('Reopen the lesson to capture the video.');
    const jpeg=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
    if(!jpeg)throw Error('The app could not create the screenshot.');
    return new File([jpeg],'Video screenshot.jpg',{type:jpeg.type});
  } finally {
    URL.revokeObjectURL(url);
  }
}
