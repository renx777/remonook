import {activeLocalWorkspace} from './workspaces';
import {appleYoutubeFrame} from './apple-youtube';
import {LinkPreview} from './LinkPreview';
import {SocialPost} from "./SocialPost";
import {useVisualTools} from './VisualTools';
import {drawingFile} from './visual-notes.mjs';
import {MusicGallery} from './Music';
import {Gallery,GalleryContext} from './Gallery';
import {useContext} from 'react';
import { ImageViewer, useImageUrl } from "./ImageTools";
import { ImageCropDialog } from "./ImageCropDialog";
import { NoteMetadataContext } from "./NoteMetadataContext";
import { isOcclusionCopy } from "./image-crop.mjs";
import { useEffect, useMemo, useState, useRef } from "react";
import { mediaLinks } from "./media.mjs";
import {formatLength,youtubeRef} from "./youtube.mjs";
import { YoutubeDetails } from "./YoutubeDetails";
import { Icon } from "./icons";
import { copyImage, imageBlob } from "./copy-image";
import type { RecordData } from "./data";

function LocalImage({ item, blob, onRemove, onResize, onOcclude }: { item: RecordData; blob: Blob | undefined; onRemove?: (id: string) => void;onResize?:(id:string,width:number)=>void;onOcclude?:(id:string)=>void }) {
  const visual=useVisualTools(),metadata=useContext(NoteMetadataContext);
  const [cropping,setCropping]=useState(false);
  const [failed,setFailed]=useState(false),[full,setFull]=useState(false),[width,setWidth]=useState(Number(item.displayWidth)||100),drag=useRef<{pointer:number;x:number;width:number;container:number}|null>(null),url=useImageUrl(item,blob);
  useEffect(()=>{if(!drag.current)setWidth(Number(item.displayWidth)||100);},[item.displayWidth]);
  useEffect(()=>{setFailed(false);},[url]);
  if((item.mimeType||'').startsWith('audio/'))return <figure className="note-image"><audio src={url||undefined} controls preload="metadata"/><figcaption>{item.credit||item.fileName}{onRemove&&<button aria-label="Remove audio" onClick={()=>onRemove(item.id)}><Icon name="close" size={16}/></button>}</figcaption></figure>;
  if((item.mimeType||'').startsWith('video/'))return <figure className="note-image"><video src={url||undefined} controls playsInline preload="metadata" style={{maxWidth:'100%',maxHeight:440}}/><figcaption><span>{item.credit||item.fileName}</span>{onRemove&&<button aria-label={`Remove video ${item.credit||item.fileName}`} onClick={()=>onRemove(item.id)}><Icon name="close" size={12}/></button>}</figcaption></figure>;
  const bounded=(value:number)=>Math.max(15,Math.min(100,Math.round(value)));
  // Uploaded pictures only: not drawings (they have Edit drawing) or the copies image-occlusion cards use.
  const canCrop=!!visual.crop&&!!blob&&/^image\//.test(item.mimeType||blob?.type||'')&&!drawingFile(item)&&!isOcclusionCopy(metadata?.doc,item.id);
  const [copyState,setCopyState]=useState(''),[menu,setMenu]=useState<{x:number;y:number}|null>(null);
  const copy=async()=>{setMenu(null);try{await copyImage(blob||imageBlob(url!));setCopyState('Image copied');}catch(e){setCopyState(e instanceof Error?e.message:String(e));}setTimeout(()=>setCopyState(''),2400);};
  const save=()=>{setMenu(null);if(!url)return;const a=document.createElement('a');a.href=url;a.download=item.fileName||'image';document.body.append(a);a.click();a.remove();};
  useEffect(()=>{if(!menu)return;const close=()=>setMenu(null);window.addEventListener('pointerdown',close);window.addEventListener('keydown',close);window.addEventListener('scroll',close,true);return()=>{window.removeEventListener('pointerdown',close);window.removeEventListener('keydown',close);window.removeEventListener('scroll',close,true);};},[menu]);
  const source=item.credit==='Video screenshot.jpg'&&item.sourceUrl&&/^https:\/\//i.test(item.sourceUrl)?youtubeRef(item.sourceUrl):null;
  const timestamp=source?.video&&new URL(item.sourceUrl).searchParams.has('t')?formatLength(source.start)||'0:00':null;
  return <figure className="note-image" onContextMenu={e=>{if(!url||failed||!(e.target as HTMLElement).closest('img'))return;e.preventDefault();e.stopPropagation();setMenu({x:e.clientX,y:e.clientY});}}>
    {menu&&<div className="image-context-menu" role="menu" aria-label="Image" style={{left:menu.x,top:menu.y}} onPointerDown={e=>e.stopPropagation()}>
      <button role="menuitem" autoFocus onClick={()=>void copy()}>Copy image</button>
      <button role="menuitem" onClick={save}>Save image as…</button>
      <button role="menuitem" onClick={()=>{setMenu(null);setFull(true);}}>Open full size</button>
      {canCrop&&<button role="menuitem" onClick={()=>{setMenu(null);setCropping(true);}}>Crop…</button>}
      {visual.ocr&&blob&&<button role="menuitem" onClick={()=>{setMenu(null);visual.ocr?.({bulletId:item.bulletId,mediaId:item.id,blob});}}>Extract text</button>}
    </div>}
    {url&&!failed?<><div className={`image-frame ${drag.current?'is-resizing':''}`} style={{width:width+'%'}}><img src={url} alt={item.credit||'Note image'} loading="lazy" draggable={false} role="button" tabIndex={0} aria-label={`View full image ${item.credit||item.fileName}`} onClick={()=>setFull(true)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();setFull(true);}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='c'){e.preventDefault();e.stopPropagation();void copy();}}} onError={()=>setFailed(true)}/>{onResize&&<button className="image-resize-handle" aria-label={`Resize image ${item.credit||item.fileName}`} title="Drag to resize · arrow keys adjust" onClick={e=>e.stopPropagation()} onPointerDown={e=>{e.stopPropagation();e.preventDefault();if(e.button>0||e.isPrimary===false)return;const container=e.currentTarget.closest('figure')!.getBoundingClientRect().width;if(!container)return;drag.current={pointer:e.pointerId,x:e.clientX,width,container};e.currentTarget.setPointerCapture?.(e.pointerId);}} onPointerMove={e=>{const start=drag.current;if(start?.pointer===e.pointerId)setWidth(bounded(start.width+(e.clientX-start.x)/start.container*100));}} onPointerUp={e=>{const start=drag.current;if(start?.pointer!==e.pointerId)return;drag.current=null;const next=bounded(start.width+(e.clientX-start.x)/start.container*100);setWidth(next);onResize(item.id,next);if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>{drag.current=null;setWidth(Number(item.displayWidth)||100);}} onLostPointerCapture={()=>{if(drag.current){drag.current=null;setWidth(Number(item.displayWidth)||100);}}} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();const next=e.key==='Home'?15:e.key==='End'?100:bounded(width+(e.key==='ArrowRight'?5:-5));setWidth(next);onResize(item.id,next);}}}>↘</button>}</div><div className="image-tools"><button onClick={()=>void copy()} title="Copy the picture (Ctrl+C on a selected image)"><Icon name="copy" size={13}/>Copy</button>{visual.ocr&&blob&&<button type="button" className="image-extract-text" onClick={()=>visual.ocr?.({bulletId:item.bulletId,mediaId:item.id,blob})}>Extract text</button>}{drawingFile(item)&&visual.drawing&&<button onClick={()=>visual.drawing?.(item.bulletId,item.id)}><Icon name="sketch" size={13}/>Edit drawing</button>}<button onClick={()=>setFull(true)}><Icon name="fullscreen" size={13}/>View full screen</button>{canCrop&&<button onClick={()=>setCropping(true)} title="Crop this picture (Undo brings the original back)"><Icon name="crop" size={13}/>Crop</button>}{onOcclude&&<button onClick={()=>onOcclude(item.id)}><Icon name="study" size={13}/>Image occlusion</button>}{onResize&&<><button onClick={()=>{setWidth(100);onResize(item.id,100);}}>Reset size</button><output aria-label="Image width">{width}%</output></>}{copyState&&<span className="image-copy-status" role="status">{copyState}</span>}</div></>:<div className="image-fallback"><Icon name="image"/><span>{url?'This image format cannot be previewed in your browser.':activeLocalWorkspace()?.peerSync?'Image unavailable here. Keep a device with the original on the same Wi-Fi.':'This attachment is unavailable.'}</span></div>}
    <figcaption><span>{item.credit||item.fileName}</span>{timestamp&&source&&<a data-lesson-timestamp href={`https://www.youtube.com/watch?v=${source.video}&t=${source.start}`}
      target="_blank" rel="noopener noreferrer" aria-label={`Jump to ${timestamp} in the video`}>{timestamp}</a>}{url&&<a href={url} download={item.fileName}>Download original</a>}{onRemove&&<button className="remove-note-image" aria-label={`Remove image ${item.credit||item.fileName}`} onClick={()=>onRemove(item.id)}><Icon name="close" size={12}/></button>}</figcaption>
    {cropping&&url&&<ImageCropDialog url={url} mimeType={item.mimeType||blob?.type||''} title={item.credit||'Picture'} onCrop={b=>visual.crop?.(item.id,b)} onClose={()=>setCropping(false)}/>}
    {full&&url&&<ImageViewer title={item.credit||'Full image'} onClose={()=>setFull(false)}><img src={url} alt={item.credit||'Full note image'}/>{visual.ocr&&blob&&<div className="image-viewer-footer"><button type="button" onClick={()=>{setFull(false);visual.ocr?.({bulletId:item.bulletId,mediaId:item.id,blob});}}>Extract text</button></div>}</ImageViewer>}
  </figure>;
}

function Embed({ item,onEdit,nodeId }: { nodeId:string;item: ReturnType<typeof mediaLinks>[number];onEdit?:()=>void }) {
  const [loaded, setLoaded] = useState(true), [failed, setFailed] = useState(false),[full,setFull]=useState(false),[showText,setShowText]=useState(false);
  const visual=useVisualTools();
  if (!item) return null;
  const embed=item.kind==='youtube'&&item.embed?appleYoutubeFrame(item.embed)?.href||item.embed:item.embed;
  if (["twitter", "reddit", "instagram", "bluesky", "tiktok"].includes(item.kind)) return <SocialPost key={item.href} url={item.href}/>;
  if (item.kind === "link") return <LinkPreview key={item.href} url={item.href} nodeId={nodeId}/>;
  return <div className={`media-embed media-${item.kind}`}>
    {loaded ? item.kind === "image" ? <>{!failed && <img src={item.href} alt="Linked note image" role="button" tabIndex={0} aria-label={onEdit?"Edit embedded image bullet":"Show image link"} onClick={()=>onEdit?onEdit():setShowText(v=>!v)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(onEdit)onEdit();else setShowText(v=>!v);}}} loading="lazy" onError={() => setFailed(true)} />}{failed && <p>Preview unavailable. Open the original link below.</p>}</> : item.kind === "audio" ? <audio src={item.href} controls preload="metadata"/> : item.kind === "video" ? <video src={item.href} controls preload="metadata" playsInline onError={()=>setFailed(true)}/> : <iframe src={embed!} title={item.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen /> : <button className="embed-placeholder" onClick={() => setLoaded(true)}><span className="embed-play"><Icon name={item.kind === "image" ? "image" : "play"} size={23} /></span><span><strong>{item.title}</strong><small>Load {item.kind === "image" ? "image" : "player"} from {new URL(item.href).hostname}</small></span></button>}
    {full&&<ImageViewer title="Linked image" onClose={()=>setFull(false)}><img src={item.href} alt="Full linked image"/>{visual.ocr&&<div className="image-viewer-footer"><button type="button" onClick={()=>{setFull(false);visual.ocr?.({bulletId:nodeId,url:item.href});}}>Extract text</button></div>}</ImageViewer>}
    {item.kind==='image'&&loaded&&!failed&&visual.ocr&&<div className="image-tools"><button type="button" className="image-extract-text" onClick={()=>visual.ocr?.({bulletId:nodeId,url:item.href})}>Extract text</button></div>}
    {item.kind==='image'&&showText&&<div className="image-embed-caption"><code>{`![](${item.href})`}</code><button onClick={()=>setFull(true)}>Full screen</button></div>}
    {(item.kind!=="image" || failed)&&<a className="embed-source" href={item.href} target="_blank" rel="noopener noreferrer">Open on {new URL(item.href).hostname}<Icon name="link" size={12} /></a>}
    {item.kind === "youtube" && <YoutubeDetails href={item.href} nodeId={nodeId}/>}
    {loaded && item.kind === "instagram" && <small className="embed-note">Public posts only. If the player is blocked, open the original.</small>}
  </div>;
}

export function MediaContent({ nodeId, text, media, assets, onRemove, onResize, onOcclude, onEdit }: { nodeId: string; text: string; media: RecordData[]; assets: Map<string, Blob>; onRemove?: (id: string) => void;onResize?:(id:string,width:number)=>void;onOcclude?:(id:string)=>void;onEdit?:()=>void }) {
  const gallery=useContext(GalleryContext);
  if(gallery?.doc.web.musicNodes?.[nodeId])return <MusicGallery doc={gallery.doc} id={nodeId} onAdd={gallery.onAdd?()=>gallery.onAdd?.(nodeId):undefined}/>;
  if(gallery?.doc.web.galleryNodes?.[nodeId])return <Gallery id={nodeId} assets={assets}/>;
  return <div className="note-media" onPointerDown={event => event.stopPropagation()}>
    {media.filter(item => item.bulletId === nodeId).map(item => <LocalImage key={item.id} item={item} blob={assets.get("media/" + item.fileName)} onRemove={onRemove} onResize={onResize} onOcclude={onOcclude} />)}
    {mediaLinks(text).map(item => <Embed key={item!.href} nodeId={nodeId} item={item} onEdit={onEdit} />)}
  </div>;
}
