import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
/** A bottom sheet on phones and a popover under its button on wider screens. Escape or the scrim closes it. */
export function Sheet({anchor,label,onClose,children,wide=false,fitHeight=false}:{anchor:HTMLElement|null;label:string;onClose:()=>void;children:ReactNode;wide?:boolean;fitHeight?:boolean}){
 const box=useRef<HTMLDivElement>(null),[pos,setPos]=useState<React.CSSProperties>({});
 useLayoutEffect(()=>{
  if(typeof window==='undefined'||window.innerWidth<=760||!anchor){setPos({});return;}
  // Buttons on the left open their popover to the right, and buttons on the right open it to the left.
  const r=anchor.getBoundingClientRect(),w=wide?560:340;
  setPos({top:Math.min(r.bottom+6,window.innerHeight-120),...(wide||fitHeight?{boxSizing:"border-box",maxHeight:window.innerHeight-Math.min(r.bottom+6,window.innerHeight-120)-16,overflow:'auto'}:{}),left:Math.max(12,Math.min(r.left+r.width/2<window.innerWidth/2?r.left:r.right-w,window.innerWidth-w-12))});
 },[anchor,wide,fitHeight]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}};
  window.addEventListener('keydown',key,true);
  box.current?.querySelector<HTMLElement>('button,input,select')?.focus();
  return ()=>{window.removeEventListener('keydown',key,true);if(anchor?.isConnected)anchor.focus();};
 },[]);
 return createPortal(<><div className="rn-sheet-scrim" onClick={onClose}/><div ref={box} className={wide?"rn-sheet is-wide":"rn-sheet"} role="dialog" aria-label={label} style={pos}>{children}</div></>,document.querySelector('.app')||document.body);
}
