import { Fragment, useEffect, createContext, useContext, useId, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/core';
import {Icon} from './icons';

import {browseCommands,blockCommands,commandScore,rankCommands} from './commands.mjs';
export const CommandAccess=createContext({signedIn:false,meeting:false,pages:false,aiReady:false});
export function SlashMenu({ editor, enabled, keyHandler, onChoose, pinned }: { pinned:boolean; editor: Editor; enabled: boolean; keyHandler: MutableRefObject<((event: KeyboardEvent) => boolean) | null>; onChoose: (id: string) => void }) {
  const [query, setQuery] = useState<{ from: number; to: number; text: string } | null>(null), [active, setActive] = useState(0), [position, setPosition] = useState({ left: 8, top: 8, maxHeight: 360, transform: 'none' });
  const dismissed = useRef(''), popup = useRef<HTMLDivElement>(null), listId = useId();
  const access=useContext(CommandAccess);
  const reason=(id:string)=>{
    if(!access.signedIn&&['dictate','photo'].includes(id))return 'Sign in required';
    if(id==='meeting'&&!access.meeting)return 'Sign in or connect Gemini';
    if(id==='page'&&!access.pages)return 'Available in Notes';
    if(id.startsWith('ai-')&&!['ai-image','ai-answer-children'].includes(id)&&!access.aiReady)return 'AI unavailable';
    return '';
  };
  const browsing=!query?.text.trim();
  const source=browsing?browseCommands:blockCommands.map(item=>({...item,group:''}));
  const candidates=query?source.map(item=>({
    ...item,label:item.id==='pin'&&pinned?'Unpin from Pinboard':item.label,
    score:commandScore(query.text,item.label,item.id),reason:reason(item.id),
    hint:!access.signedIn&&item.id.startsWith('ai-')?'Sign in to generate':''
  })):[];
  const items=browsing?candidates:rankCommands(candidates).sort((a,b)=>b.score-a.score||Number(!!a.reason)-Number(!!b.reason));
  const selected=items[active]&&!items[active].reason?active:-1;
  useEffect(()=>{
    if(!query)return;
    const field=editor.view.dom;
    field.setAttribute('aria-controls',listId);
    if(selected>=0)field.setAttribute('aria-activedescendant',listId+'-'+selected);
    return ()=>{field.removeAttribute('aria-controls');field.removeAttribute('aria-activedescendant')};
  },[editor,listId,selected,!!query]);
  useEffect(() => {
    const update = () => {
      const { from, to, $from } = editor.state.selection;
      const before = $from.parent.textBetween(0, $from.parentOffset, '\n', '\n');
      // Match a command at the caret, at line start or following whitespace.
      const match = enabled && editor.isFocused && from === to && /(?:^|\s)(\/[a-z0-9 -]*)$/i.exec(before);
      if (!match) { dismissed.current='';setQuery(null);return; }
      if(dismissed.current===before){setQuery(null);return;}
      const commandText=match[1];
      setQuery(previous => { if (previous?.text !== commandText.slice(1)) setActive(0); return { from: from-commandText.length, to: from, text: commandText.slice(1) }; });
      try {
        const caret = editor.view.coordsAtPos(from);
        const viewport = window.visualViewport;
        const top = viewport?.offsetTop ?? 0, left = viewport?.offsetLeft ?? 0;
        const width = viewport?.width ?? window.innerWidth;
        const below = top + (viewport?.height ?? window.innerHeight) - caret.bottom - 14;
        const above = caret.top - top - 14;
        const height = Math.min(476, Math.max(64, below, above));
        setPosition({
          left: Math.max(left+8, Math.min(caret.left, left+width-344-8)),
          top: below >= height ? caret.bottom+6 : Math.max(top+8+height, caret.top-6),
          transform: below >= height ? 'none' : 'translateY(-100%)',
          maxHeight: height
        });
      } catch { /* Detached editor. */ }
    };
    const blur = () => setQuery(null);
    editor.on('transaction', update); editor.on('focus', update); editor.on('blur', blur);
    const viewport=window.visualViewport;
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update); window.addEventListener('scroll', update, true); update();
    return () => { viewport?.removeEventListener('resize',update); viewport?.removeEventListener('scroll',update); editor.off('transaction', update); editor.off('focus', update); editor.off('blur', blur); window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [editor, enabled]);
  const choose = (id: string) => {
    if (!query || reason(id)) return;
    setQuery(null);
    editor.commands.deleteRange({ from: query.from, to: query.to });
    onChoose(id);
  };
  keyHandler.current = event => {
    if (!query || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false;
    if (event.key === 'Escape') { dismissed.current = editor.state.selection.$from.parent.textBetween(0,editor.state.selection.$from.parentOffset,'\n','\n'); setQuery(null); return true; }
    if (items.length && ['ArrowDown','ArrowUp'].includes(event.key)) {
      const direction=event.key==='ArrowDown'?1:-1;
      for(let step=1;step<=items.length;step++){
        const next=(Math.max(0,selected)+direction*step+items.length)%items.length;
        if(!items[next].reason){setActive(next);break}
      }
      return true;
    }
    if (items.length && !event.shiftKey && ['Enter','Tab'].includes(event.key)) {
      if(selected>=0)choose(items[selected].id);
      return true;
    }
    return false;
  };
  useEffect(() => { const list=popup.current?.querySelector('.slash-results');
    if(list && selected===0)list.scrollTop=0;
    else list?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' }); }, [selected,query?.text]);
  useEffect(() => () => { keyHandler.current = null; }, [keyHandler]);
  if (!query) return null;
  return createPortal(<div className="slash-menu action-slash-menu" ref={popup} style={position} onPointerDown={e => e.stopPropagation()} onMouseDown={e => { e.preventDefault(); e.stopPropagation(); }}>
    <div className="slash-results" id={listId} role="listbox" aria-label="Bullet commands">{items.map((item, i) => <Fragment key={item.id}>
      {browsing && item.group!==items[i-1]?.group && <div role="presentation" className="slash-heading">{item.group}</div>}
      <button type="button" role="option" id={listId+'-'+i} tabIndex={-1} disabled={!!item.reason} aria-selected={selected === i} onMouseMove={() => !item.reason&&setActive(i)} onClick={() => choose(item.id)}><span className="slash-action-icon" aria-hidden="true">{['H1','H2','H3','¶'].includes(item.icon)?item.icon:<Icon name={item.icon} size={16}/>}</span><span title={item.detail}>{item.label}{(item.reason||item.hint)&&<small>{item.reason||item.hint}</small>}</span><kbd>{item.keys.replace('Ctrl', /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl')}</kbd></button>
    </Fragment>)}</div>
    {position.maxHeight>=220 && selected>=0 && <div className="slash-context">
      <span>{items[selected].detail}</span><kbd aria-hidden="true">↵</kbd>
    </div>}
    {!items.length && <p>No commands found. Press Escape to keep your text.</p>}
  </div>, editor.view.dom.closest('.app') || document.body);
}
