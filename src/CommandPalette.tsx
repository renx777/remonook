import {commandScore} from './commands.mjs';
import {useDeferredValue,useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {CommandDialog} from './CommandDialog';
import {Command,defaultFilter} from 'cmdk';
import type {Node} from './data';
import {Icon} from './icons';
import './command-palette.css';
import {snapshotIndex} from './outline-snapshot.mjs';
import {usePaletteSearch} from './usePaletteSearch';
import {paletteLabel} from './palette-search.mjs';
import {EmojiText} from './AnimatedEmoji';
// Link the combobox to the rendered option, including cmdk's initial selection.
function SelectionAnnouncement({input,list}:{input:RefObject<HTMLInputElement|null>;list:RefObject<HTMLDivElement|null>}) {
  useEffect(()=>{
    const field=input.current, results=list.current;
    if(!field||!results)return;
    const update=()=>{
      const selected=results.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
      const current=field.getAttribute('aria-activedescendant');
      if(selected?.id&&current!==selected.id)field.setAttribute('aria-activedescendant',selected.id);
      else if(!selected&&current)field.removeAttribute('aria-activedescendant');
    };
    const observer=new MutationObserver(update);
    observer.observe(results,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected']});
    observer.observe(field,{attributes:true,attributeFilter:['aria-activedescendant']});
    update();
    return()=>observer.disconnect();
  },[input,list]);
  return null;
}
const emptyDefaults:{nodes:Node[]|null;matches:{id:string;score:number}[]}={nodes:null,matches:[]};
export type PaletteAction={id:string;commandId?:string;disabledReason?:string;label:string;keywords?:string[];icon?:string;disabled?:boolean;run:()=>void|Promise<void>};
export function CommandPalette({nodes,actions,onChoose,onClose,container}:{nodes:Node[];actions:PaletteAction[];onChoose:(id:string)=>void|Promise<void>;onClose:()=>void;container?:HTMLElement|null}) {
  const [query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const input=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null),running=useRef(false);
  const index=useMemo(()=>snapshotIndex(nodes).byId,[nodes]);
  const search=usePaletteSearch(nodes,query),blank=!query.trim();
  // Let the focused input and actions commit before the default note list.
  const defaults=useMemo(()=>blank?{nodes,matches:search.matches}:emptyDefaults,[nodes,blank,blank?search.matches:null]);
  const deferred=useDeferredValue(defaults,emptyDefaults);
  const matches=blank?(deferred.nodes===nodes?deferred.matches:[]):search.matches;
  const total=search.total,pending=search.pending||(blank&&deferred!==defaults);
  const notes=matches.map(({id})=>index.get(id)).filter((node):node is Node=>!!node);
  const commands=actions.map(action=>({action,score:query.trim()?commandScore(query,action.label,action.commandId||action.id,action.keywords?.join(' '))||(query.trim().length>=3?defaultFilter(action.label,query.trim(),action.keywords):0):1})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score).map(item=>item.action);
  const select=async(run:()=>void|Promise<void>)=>{if(running.current)return;running.current=true;setBusy(true);setError('');try{await run();onClose();}catch(e){setError(e instanceof Error?e.message:'This action could not be completed. Try again.');requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));}finally{running.current=false;setBusy(false);}};
  return <CommandDialog onClose={()=>{if(!running.current)onClose();}} busy={busy} container={container}>
      <Command label="Commands & notes" shouldFilter={false} loop vimBindings={false} disablePointerSelection>
        <div className="command-search"><Icon name="search" size={20}/><Command.Input ref={input} value={query} onValueChange={setQuery} placeholder="Search commands and notes…" aria-label="Search commands and notes" disabled={busy}/><button type="button" disabled={busy} onClick={()=>{if(!running.current)onClose();}} aria-label="Close command palette"><Icon name="close" size={18}/></button></div>
        {error&&<p role="alert" className="command-error">{error}</p>}
        <Command.List ref={list} aria-label="Commands and matching notes" aria-busy={busy||pending}>
          {!pending&&!commands.length&&!notes.length&&<div className="command-empty" role="status">No matches. Try a different word.</div>}
          {!!commands.length&&<Command.Group heading="Actions">{commands.map(action=><Command.Item key={action.id} value={'action:'+action.id} disabled={busy||action.disabled} onSelect={()=>void select(action.run)}><Icon name={action.icon||'chevron'} size={17}/><span>{action.label}{action.disabled&&action.disabledReason&&<small>{action.disabledReason}</small>}</span></Command.Item>)}</Command.Group>}
          {pending&&<div className="command-empty" role="status">{blank?"Loading notes…":"Searching notes…"}</div>}
          {!!notes.length&&<Command.Group heading={query.trim()?'Matching notes':'Your notes'}>{notes.map(node=><Command.Item key={node.id} value={'note:'+node.id} disabled={busy} onSelect={()=>void select(()=>onChoose(node.id))}><Icon name="notes" size={17}/><span><strong><EmojiText text={paletteLabel(node.text)}/></strong><small><EmojiText text={paletteLabel(index.get(node.parentId||'')?.text||'Home')}/></small></span><Icon name="chevron" size={13}/></Command.Item>)}</Command.Group>}
        </Command.List><footer className="command-footer"><span>↑ ↓ Navigate · Enter Open</span><span>{busy?'Opening…':pending?(blank?'Loading…':'Searching…'):total?`${Math.min(total,40)}${total>40?' of '+total:''} notes`:'Esc Close'}</span></footer>
        <SelectionAnnouncement input={input} list={list}/>
      </Command>
  </CommandDialog>;
}
