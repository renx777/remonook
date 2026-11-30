import {useEffect, useRef, useState, type ComponentType} from 'react';
import type {Editor} from '@tiptap/core';
import type {MutableRefObject} from 'react';
import {emojiQuery} from './emoji-suggestions.mjs';
import {useEmojiLibrary} from './AnimatedEmoji';

type Props = {editor: Editor; nodeId: string; enabled: boolean; keyHandler: MutableRefObject<((event: KeyboardEvent) => boolean) | null>};
/** Listen for the trigger without loading catalog data during ordinary typing. */
export function InlineEmojiLoader(props: Props) {
  const {editor, enabled} = props, {onInsert} = useEmojiLibrary();
  const [Picker,setPicker] = useState<ComponentType<Props> | null>(null);
  const [error,setError] = useState(false);
  const [waiting,setWaiting] = useState(false);
  const attempt = useRef(0);
  useEffect(()=>{
    if(Picker || !enabled || !onInsert)return;
    let active=true, loading=false;
    const pendingKeys=(event:KeyboardEvent)=>{
      if(!loading||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||!['Enter','Tab'].includes(event.key))return false;
      const {from,to,$from}=editor.state.selection;
      return from===to&&!!emojiQuery($from.parent.textBetween(0,$from.parentOffset,'\n'),$from.parentOffset);
    };
    const update=()=>{
      if(loading || editor.isDestroyed || !editor.isFocused)return;
      const {from,to,$from}=editor.state.selection;
      if(from!==to || editor.isActive('code') || !emojiQuery($from.parent.textBetween(0,$from.parentOffset,'\n'),$from.parentOffset))return;
      // A failed chunk retries on the next trigger, with a short backoff.
      if(Date.now()-attempt.current<1500)return;
      loading=true;attempt.current=Date.now();setWaiting(true);props.keyHandler.current=pendingKeys;
      void import('./InlineEmojiPicker').then(module=>{
        if(active){setWaiting(false);setError(false);setPicker(()=>module.InlineEmojiPicker);}
      }).catch(()=>{if(active){loading=false;setWaiting(false);setError(true);}});
    };
    editor.on('transaction',update);editor.on('focus',update);update();
    return()=>{active=false;editor.off('transaction',update);editor.off('focus',update);if(props.keyHandler.current===pendingKeys)props.keyHandler.current=null;};
  },[editor,enabled,onInsert,Picker,props.keyHandler]);
  return Picker ? <Picker {...props}/> : waiting ? <span role="status">Loading emoji search…</span> : error ? <span role="status">Emoji search could not load. Type a new emoji query to retry.</span> : null;
}
