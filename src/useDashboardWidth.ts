import {useLayoutEffect,useRef,useState} from 'react';

/** Use the browser's completed content-box measurement: never mount the grid at
 * a guessed desktop width, then force synchronous layout to correct it. */
export function useDashboardWidth(){
 const containerRef=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0);
 useLayoutEffect(()=>{
  const el=containerRef.current;if(!el)return;
  if(typeof ResizeObserver==='undefined'){
   const measure=()=>setWidth(el.clientWidth);
   measure();window.addEventListener('resize',measure);
   return()=>window.removeEventListener('resize',measure);
  }
  const observer=new ResizeObserver(entries=>{
   const entry=entries[0];if(entry)setWidth(Math.round(entry.contentRect.width));
  });
  observer.observe(el);return()=>observer.disconnect();
 },[]);
 return {width,containerRef,mounted:width>0};
}
