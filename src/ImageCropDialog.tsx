import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {ImageDialog} from './ImageTools';
import {CROP_ASPECTS,clampCrop,initialCrop,cropOutputType} from './image-crop.mjs';
import './image-crop.css';

type Rect={x:number;y:number;w:number;h:number};
type Drag={pointer:number;mode:string;startX:number;startY:number;rect:Rect;scale:number};
const HANDLES=['nw','n','ne','e','se','s','sw','w'];
const LIMIT=2*1024*1024;

/** Draws the crop at the picture's own resolution and returns it as a Blob of at most 2 MB. */
async function cropBlob(image:HTMLImageElement,rect:Rect,mimeType:string):Promise<Blob>{
  const canvas=document.createElement('canvas');canvas.width=rect.w;canvas.height=rect.h;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('This browser can’t crop pictures.');
  ctx.drawImage(image,rect.x,rect.y,rect.w,rect.h,0,0,rect.w,rect.h);
  const make=(type:string,quality?:number)=>new Promise<Blob|null>(r=>canvas.toBlob(r,type,quality));
  const type=cropOutputType(mimeType);let blob=await make(type,type==='image/jpeg'?.92:undefined);
  // A large PNG crop can exceed the 2 MB attachment limit; JPEG usually fits.
  if(blob&&blob.size>LIMIT&&type==='image/png')blob=await make('image/jpeg',.9);
  canvas.width=canvas.height=0;
  if(!blob)throw Error('The picture could not be cropped.');
  if(blob.size>LIMIT)throw Error('The cropped picture is larger than 2 MB. Choose a smaller area.');
  return blob;
}

/** Crop an uploaded picture: drag the box or its handles, pick a shape, then Crop. */
export function ImageCropDialog({url,mimeType,title,onCrop,onClose}:{url:string;mimeType:string;title:string;onCrop:(blob:Blob)=>Promise<void>|void;onClose:()=>void}){
  const image=useRef<HTMLImageElement>(null),drag=useRef<Drag|null>(null);
  const [size,setSize]=useState<{w:number;h:number}|null>(null),[rect,setRect]=useState<Rect|null>(null),[aspect,setAspect]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const loaded=()=>{const img=image.current;if(!img?.naturalWidth)return;setSize({w:img.naturalWidth,h:img.naturalHeight});setRect(initialCrop(img.naturalWidth,img.naturalHeight,0));};
  useEffect(()=>{if(image.current?.complete)loaded();},[]);
  const scale=()=>{const img=image.current;return img&&size?size.w/img.getBoundingClientRect().width:1;};
  const pick=(value:number)=>{setAspect(value);if(size)setRect(initialCrop(size.w,size.h,value));};
  const start=(mode:string)=>(e:ReactPointerEvent<HTMLElement>)=>{if(!rect||busy)return;e.preventDefault();e.stopPropagation();(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);drag.current={pointer:e.pointerId,mode,startX:e.clientX,startY:e.clientY,rect,scale:scale()};};
  const move=(e:ReactPointerEvent<HTMLElement>)=>{const d=drag.current;if(!d||d.pointer!==e.pointerId||!size)return;const dx=(e.clientX-d.startX)*d.scale,dy=(e.clientY-d.startY)*d.scale,r=d.rect;
    if(d.mode==='move'){setRect(clampCrop({...r,x:r.x+dx,y:r.y+dy},size.w,size.h,0));return;}
    let {x,y,w,h}=r;
    if(d.mode.includes('e'))w=r.w+dx;if(d.mode.includes('s'))h=r.h+dy;
    if(d.mode.includes('w')){w=r.w-dx;x=r.x+dx;}if(d.mode.includes('n')){h=r.h-dy;y=r.y+dy;}
    // With a fixed shape, edge handles drive the other side too.
    if(aspect>0&&(d.mode==='n'||d.mode==='s'))w=h*aspect;if(aspect>0&&(d.mode==='e'||d.mode==='w'))h=w/aspect;
    setRect(clampCrop({x,y,w,h},size.w,size.h,aspect,d.mode.includes('w')||d.mode.includes('n')?d.mode:'se'));};
  const end=(e:ReactPointerEvent<HTMLElement>)=>{if(drag.current?.pointer===e.pointerId)drag.current=null;};
  const keys=(e:React.KeyboardEvent)=>{if(!rect||!size||!e.key.startsWith('Arrow'))return;e.preventDefault();e.stopPropagation();const step=Math.max(1,Math.round(Math.min(size.w,size.h)/50)),dx=e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,dy=e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0;
    setRect(e.shiftKey?clampCrop({...rect,w:rect.w+dx,h:rect.h+dy},size.w,size.h,aspect):clampCrop({...rect,x:rect.x+dx,y:rect.y+dy},size.w,size.h,0));};
  const apply=async()=>{if(!rect||!image.current)return;setBusy(true);setError('');try{await onCrop(await cropBlob(image.current,rect,mimeType));onClose();}catch(e){setError(e instanceof Error?e.message:String(e));setBusy(false);}};
  const pct=(v:number,total:number)=>`${(v/total)*100}%`;
  return <ImageDialog title="Crop picture" onClose={onClose} className="image-crop-dialog">
    <div className="image-crop-shapes" role="group" aria-label="Crop shape">{CROP_ASPECTS.map(([label,value])=><button type="button" key={label as string} aria-pressed={aspect===value} onClick={()=>pick(value as number)}>{label}</button>)}</div>
    <div className="image-crop-stage">
      <div className="image-crop-frame">
        <img ref={image} src={url} alt={title} draggable={false} onLoad={loaded}/>
        {rect&&size&&<div className="image-crop-box" role="slider" tabIndex={0} aria-label="Crop area. Arrow keys move it; Shift and arrow keys resize it." aria-valuetext={`${rect.w} by ${rect.h} pixels`}
          style={{left:pct(rect.x,size.w),top:pct(rect.y,size.h),width:pct(rect.w,size.w),height:pct(rect.h,size.h)}}
          onPointerDown={start('move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={keys}>
          {HANDLES.map(h=><span key={h} className={`image-crop-handle is-${h}`} aria-hidden="true" onPointerDown={start(h)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/>)}
        </div>}
      </div>
    </div>
    <div className="image-crop-actions">
      <span className="image-crop-size">{rect?`${rect.w} × ${rect.h}`:''}</span>
      {error&&<span role="alert" className="image-crop-error">{error}</span>}
      <button type="button" disabled={busy||!size} onClick={()=>size&&setRect(initialCrop(size.w,size.h,aspect))}>Reset</button>
      <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
      <button type="button" className="primary" disabled={busy||!rect} onClick={()=>void apply()}>{busy?'Cropping…':'Crop'}</button>
    </div>
  </ImageDialog>;
}
