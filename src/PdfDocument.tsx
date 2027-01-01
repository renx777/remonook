import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useVirtualizer} from '@tanstack/react-virtual';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {PdfPage} from './PdfPage';
import {PdfCaptureOverlay} from './PdfCaptureOverlay';
import type {PdfSearchHit} from './pdf-navigation';
import type {CaptureRect} from './pdf-capture';
type Annotation={id:string;unit:number;color:string;style?:string;rects:{x:number;y:number;w:number;h:number}[]};
export type PdfFit='auto'|'width'|'page';
export function PdfDocument({pdf,scroll,request,zoom,fit,highlights,focused,onUnit,onHost,onReady,onLoading,onError,searchHit,captureMode=false,captureBusy=false,onCapture,onlyUnit}:{searchHit?:PdfSearchHit|null;captureMode?:boolean;captureBusy?:boolean;onCapture?:(unit:number,rect:CaptureRect)=>void;pdf:PDFDocumentProxy;scroll:React.RefObject<HTMLDivElement|null>;request:{unit:number;sequence:number};zoom:number;fit:PdfFit;highlights:Annotation[];focused?:string;onUnit:(unit:number)=>void;onHost:(unit:number,host:HTMLDivElement|null)=>void;onReady:(unit:number)=>void;onLoading:(unit:number)=>void;onError:(message:string)=>void;onlyUnit?:number}){
 const [measured,setMeasured]=useState<Record<number,{width:number;height:number}>>({}),pageHosts=useRef(new Map<number,HTMLDivElement>()),pendingJump=useRef<number|null>(null);
 const [size,setSize]=useState({width:0,height:0}),[pageSize,setPageSize]=useState({width:816,height:1056});const initial=useRef(onlyUnit??request.unit);
 const locked=Number.isInteger(onlyUnit);
 useEffect(()=>{const element=scroll.current;if(!element)return;const measure=()=>setSize({width:Math.max(100,element.clientWidth-16),height:Math.max(100,element.clientHeight-16)});measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();},[scroll]);
 useEffect(()=>{let active=true;const probe=locked?(onlyUnit!+1):1;void pdf.getPage(Math.max(1,Math.min(pdf.numPages,probe))).then(page=>{if(active){const viewport=page.getViewport({scale:96/72});setPageSize({width:viewport.width,height:viewport.height});}}).catch(()=>{});return()=>{active=false;};},[pdf,locked,onlyUnit]);
 const ratio=pageSize.height/pageSize.width,base=fit==='width'?size.width:fit==='page'?Math.min(size.width,size.height/ratio):Math.min(size.width,pageSize.width),width=Math.max(100,Math.round(base*zoom)),estimate=width*ratio+12;
 const virtual=useVirtualizer<HTMLDivElement,HTMLDivElement>({count:locked?1:pdf.numPages,getScrollElement:()=>scroll.current,estimateSize:()=>estimate,overscan:locked?0:1,enabled:!locked&&size.width>0,initialOffset:()=>initial.current*estimate});
 const items=locked?[{key:'daily-'+onlyUnit,index:onlyUnit!,start:0}]:virtual.getVirtualItems();
 const offset=virtual.scrollOffset||0,viewport=scroll.current?.clientHeight||size.height;
 let visible=locked?onlyUnit!:(virtual.range?.startIndex??request.unit),most=0;
 if(!locked)for(const item of virtual.getVirtualItems()){const overlap=Math.max(0,Math.min(item.end,offset+viewport)-Math.max(item.start,offset));if(overlap>most){most=overlap;visible=item.index;}}
 const lastVisible=useRef(onlyUnit??request.unit),previousRequest=useRef(-1);
 useEffect(()=>{lastVisible.current=visible;onUnit(visible);},[visible,onUnit]);
 useLayoutEffect(()=>{if(locked||!size.width)return;const destination=previousRequest.current!==request.sequence?request.unit:lastVisible.current;previousRequest.current=request.sequence;pendingJump.current=destination;virtual.measure();virtual.scrollToIndex(destination,{align:'start'});},[locked,request.sequence,width,size.height]);
 useLayoutEffect(()=>{if(locked)return;const index=pendingJump.current;if(index===null||measured[index]?.width!==width)return;const row=pageHosts.current.get(index)?.closest<HTMLDivElement>('.reader-pdf-slot');if(row){virtual.measureElement(row);virtual.scrollToIndex(index,{align:'start'});pendingJump.current=null;}},[locked,request.sequence,measured,width]);
 const totalHeight=locked?(measured[onlyUnit!]?.width===width?measured[onlyUnit!].height+12:estimate):virtual.getTotalSize();
 return <div className="reader-pdf-document" style={{height:totalHeight,width,minWidth:width}} aria-label={locked?'Daily PDF page':'PDF pages'}>{items.map(item=><div key={item.key} ref={locked?undefined:virtual.measureElement} data-index={item.index} className="reader-pdf-slot" style={{position:'absolute',top:0,left:0,width:'100%',minHeight:measured[item.index]?.width===width?measured[item.index].height+12:estimate,transform:`translateY(${item.start}px)`}}>
  <PdfPage searchHit={searchHit?.unit===item.index?searchHit:null} pdf={pdf} unit={item.index} zoom={1} containerRef={host=>{if(host)pageHosts.current.set(item.index,host);else pageHosts.current.delete(item.index);onHost(item.index,host);}} onLoading={()=>onLoading(item.index)} onReady={()=>{const host=pageHosts.current.get(item.index);if(host){const height=host.getBoundingClientRect().height;setMeasured(values=>values[item.index]?.width===width&&values[item.index]?.height===height?values:{...values,[item.index]:{width,height}});}onReady(item.index);}} onError={onError} overlay={<><div className="reader-pdf-highlights" aria-hidden="true">{highlights.filter(h=>h.unit===item.index&&h.style!=='text').flatMap(h=>h.rects.map((r,i)=><span key={h.id+':'+i} data-color={h.color} className={h.id===focused?'is-target':''} style={{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'}}/>))}</div><div className="reader-pdf-text-colours" aria-hidden="true">{highlights.filter(h=>h.unit===item.index&&h.style==='text').flatMap(h=>h.rects.map((r,i)=><span key={h.id+':'+i} data-color={h.color} className={h.id===focused?'is-target':''} style={{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'}}/>))}</div>{captureMode&&onCapture&&<PdfCaptureOverlay disabled={captureBusy} onCapture={rect=>onCapture(item.index,rect)}/>}</>}/>
 </div>)}</div>;
}
