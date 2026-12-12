import {useLayoutEffect,useRef} from 'react';
import type {Editor} from '@tiptap/core';
import {autoUpdate,computePosition,flip,offset,shift} from '@floating-ui/react-dom';
import {Bold,Italic,Underline,Link2,BookOpen} from 'lucide-react';

export function PageSelection({editor,link,card}:{editor:Editor;link:()=>void;card:()=>void}){
  const ref=useRef<HTMLDivElement>(null);
  const {from,to}=editor.state.selection;
  useLayoutEffect(()=>{
    const box=ref.current!;
    const root=editor.view.dom.closest('.document-page')!;
    const dock=root.querySelector('.page-dock')!;
    const anchor={contextElement:editor.view.dom,getBoundingClientRect:()=>{
      const pos=editor.view.coordsAtPos(from);
      return new DOMRect(pos.left,pos.top,0,pos.bottom-pos.top);
    }};
    let active=true;
    const stop=autoUpdate(anchor,box,async()=>{
      if(editor.isDestroyed)return;
      const top=dock.getBoundingClientRect().bottom;
      const rect=anchor.getBoundingClientRect();
      if(rect.top<top||rect.bottom>root.getBoundingClientRect().bottom){box.style.visibility='hidden';return;}
      const pos=await computePosition(anchor,box,{strategy:'fixed',placement:'top',
        middleware:[offset(7),flip({padding:{top:top+4}}),shift({padding:8})]});
      if(active)Object.assign(box.style,{visibility:'visible',left:pos.x+'px',top:pos.y+'px'});
    });
    return ()=>{active=false;stop();};
  },[editor,from,to]);
  return <div className="page-selection" ref={ref} role="group" aria-label="Selected text" onMouseDown={e=>e.preventDefault()}>
    {[
      {name:'Bold',icon:Bold,run:()=>editor.chain().focus().toggleBold().run()},
      {name:'Italic',icon:Italic,run:()=>editor.chain().focus().toggleItalic().run()},
      {name:'Underline',icon:Underline,run:()=>editor.chain().focus().toggleUnderline().run()},
      {name:'Link',icon:Link2,run:link},
      {name:'Flashcard',icon:BookOpen,run:card},
    ].map(({name,icon:Icon,run})=><button key={name} type="button" aria-label={name+' selection'} title={name}
      aria-pressed={name==='Flashcard'?undefined:editor.isActive(name.toLowerCase())} onClick={run}><Icon size={16}/></button>)}
  </div>;
}
