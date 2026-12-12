// Pages Phase 3 controls (docs/PAGES.md): a context bar for tables, images and callouts, and a block handle for
// moving blocks by drag (mouse or touch) or with the arrow keys. All changes go through page-blocks.ts commands,
// so each one is a single page edit and a single undo step.
import {useEffect, useRef, useState} from 'react';
import type {Editor} from '@tiptap/core';
import {NodeSelection} from '@tiptap/pm/state';
import {GripVertical, Rows3, Columns3, PanelTop, Trash, TextAlignStart, TextAlignCenter, TextAlignEnd, ArrowUp, ArrowDown, ArrowLeft, ArrowRight} from 'lucide-react';
import {CALLOUT_TYPES, calloutLabel, IMAGE_WIDTHS, MAX_ALT, moveTopBlock, type CalloutType} from './page-blocks';

const button = (label: string, icon: React.ReactNode, run: () => void, {pressed, disabled, text}: {pressed?: boolean; disabled?: boolean; text?: string} = {}) =>
  <button type="button" key={label} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled}
    onMouseDown={event => event.preventDefault()} onClick={run}>{icon}{text && <span>{text}</span>}</button>;

const WIDTH_LABELS: Record<string, string> = {'25%': 'S', '50%': 'M', '75%': 'L', '100%': 'Full'};

export function PageContextBar({editor, disabled}: {editor: Editor; disabled: boolean}) {
  const chain = () => editor.chain().focus();
  const {selection} = editor.state;
  const image = selection instanceof NodeSelection && selection.node.type.name === 'image' ? selection.node : null;
  const [alt, setAlt] = useState<string | null>(null);
  const imageAt = image ? selection.from : -1;
  useEffect(() => setAlt(null), [imageAt]);
  if (image) {
    const width = image.attrs.width as string | null, place = image.attrs.align as string | null;
    const saveAlt = (event: React.FormEvent) => {
      event.preventDefault();
      // Keep the image selected so the bar stays with it.
      editor.chain().setNodeSelection(imageAt).setImageAlt(alt || '').run();
      setAlt(null);
      editor.view.focus();
    };
    return <><div className="page-context-bar" role="toolbar" aria-label="Image layout">
      <span className="page-context-label">Image</span>
      {IMAGE_WIDTHS.map(w => button(`Image width ${WIDTH_LABELS[w]}`, null, () => chain().setImageLayout({width: w}).run(), {pressed: width === w, disabled, text: WIDTH_LABELS[w]}))}
      {button('Original image size', null, () => chain().setImageLayout({width: null}).run(), {pressed: !width, disabled, text: 'Auto'})}
      <span className="page-toolbar-separator" aria-hidden="true"/>
      {button('Image left', <TextAlignStart size={16}/>, () => chain().setImageLayout({align: 'left'}).run(), {pressed: place === 'left', disabled})}
      {button('Image center', <TextAlignCenter size={16}/>, () => chain().setImageLayout({align: place === 'center' ? null : 'center'}).run(), {pressed: place === 'center', disabled})}
      {button('Image right', <TextAlignEnd size={16}/>, () => chain().setImageLayout({align: 'right'}).run(), {pressed: place === 'right', disabled})}
      <span className="page-toolbar-separator" aria-hidden="true"/>
      {button('Edit alt text', null, () => setAlt(String(image.attrs.alt || '')), {disabled, text: image.attrs.alt ? 'Alt text' : 'Add alt text', pressed: alt !== null})}
    </div>
    {alt !== null && <form className="page-link-form page-alt-form" onSubmit={saveAlt}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setAlt(null); editor.view.focus(); } }}>
      <input aria-label="Image alt text" placeholder="Describe the image for screen readers and as its caption" maxLength={MAX_ALT}
        value={alt} autoFocus onChange={event => setAlt(event.target.value)}/>
      <button type="submit" disabled={disabled}>Save</button>
      <button type="button" onClick={() => { setAlt(null); editor.view.focus(); }}>Cancel</button>
    </form>}</>;
  }
  if (editor.isActive('table')) {
    return <div className="page-context-bar" role="toolbar" aria-label="Table">
      <span className="page-context-label">Table</span>
      {button('Add row above', <><ArrowUp size={13}/><Rows3 size={15}/></>, () => chain().addRowBefore().run(), {disabled})}
      {button('Add row below', <><ArrowDown size={13}/><Rows3 size={15}/></>, () => chain().addRowAfter().run(), {disabled})}
      {button('Delete row', <><Trash size={13}/><Rows3 size={15}/></>, () => chain().deleteRow().run(), {disabled})}
      <span className="page-toolbar-separator" aria-hidden="true"/>
      {button('Add column left', <><ArrowLeft size={13}/><Columns3 size={15}/></>, () => chain().addColumnBefore().run(), {disabled})}
      {button('Add column right', <><ArrowRight size={13}/><Columns3 size={15}/></>, () => chain().addColumnAfter().run(), {disabled})}
      {button('Delete column', <><Trash size={13}/><Columns3 size={15}/></>, () => chain().deleteColumn().run(), {disabled})}
      <span className="page-toolbar-separator" aria-hidden="true"/>
      {(() => {
        const current = (editor.isActive('tableHeader') ? editor.getAttributes('tableHeader') : editor.getAttributes('tableCell')).align || null;
        return <>
          {button('Align column left', <TextAlignStart size={16}/>, () => chain().setColumnAlign(current === 'left' ? null : 'left').run(), {pressed: current === 'left', disabled})}
          {button('Align column center', <TextAlignCenter size={16}/>, () => chain().setColumnAlign(current === 'center' ? null : 'center').run(), {pressed: current === 'center', disabled})}
          {button('Align column right', <TextAlignEnd size={16}/>, () => chain().setColumnAlign(current === 'right' ? null : 'right').run(), {pressed: current === 'right', disabled})}
          <span className="page-toolbar-separator" aria-hidden="true"/>
        </>;
      })()}
      {button('Header row', <PanelTop size={16}/>, () => chain().toggleHeaderRow().run(), {pressed: editor.isActive('tableHeader'), disabled})}
      {button('Delete table', <Trash size={16}/>, () => chain().deleteTable().run(), {disabled})}
    </div>;
  }
  if (editor.isActive('callout')) {
    const type = editor.getAttributes('callout').type as CalloutType;
    return <div className="page-context-bar" role="toolbar" aria-label="Callout">
      <span className="page-context-label">Callout</span>
      <select aria-label="Callout type" value={type} disabled={disabled} onChange={event => chain().setCallout(event.target.value as CalloutType).run()}>
        {CALLOUT_TYPES.map(t => <option key={t} value={t}>{calloutLabel[t]}</option>)}
      </select>
      {button('Remove callout', null, () => chain().unsetCallout().run(), {disabled, text: 'Remove'})}
    </div>;
  }
  return null;
}

/** The block under the pointer (or holding the caret on touch screens) gets a handle in the margin. */
export function PageBlockHandle({editor}: {editor: Editor}) {
  const handle = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [drop, setDrop] = useState<{target: number; top: number} | null>(null);
  const [message, setMessage] = useState('');
  const dragging = useRef(false);
  const blocks = () => {
    const out: {index: number; el: HTMLElement}[] = [];
    let offset = 0;
    editor.state.doc.forEach((child, _o, index) => {
      const el = editor.view.nodeDOM(offset);
      if (el instanceof HTMLElement) out.push({index, el});
      offset += child.nodeSize;
    });
    return out;
  };
  const host = () => editor.view.dom.closest('.page-body') as HTMLElement | null;
  const selected = editor.state.selection.$from.index(0);
  const index = hovered ?? selected;
  const target = blocks().find(block => block.index === index);
  const top = target && host() ? target.el.getBoundingClientRect().top - host()!.getBoundingClientRect().top : null;

  useEffect(() => {
    const dom = editor.view.dom;
    const over = (event: PointerEvent) => {
      if (dragging.current || event.pointerType !== 'mouse') return;
      let el = event.target as HTMLElement | null;
      while (el && el.parentElement !== dom) el = el.parentElement;
      const found = el ? blocks().find(block => block.el === el) : undefined;
      if (found) setHovered(found.index);
    };
    const leave = (event: PointerEvent) => {
      if (!dragging.current && !(event.relatedTarget instanceof globalThis.Node && handle.current?.contains(event.relatedTarget))) setHovered(null);
    };
    dom.addEventListener('pointermove', over);
    dom.addEventListener('pointerleave', leave);
    return () => { dom.removeEventListener('pointermove', over); dom.removeEventListener('pointerleave', leave); };
  }, [editor]);

  if (top === null || !editor.isEditable) return null;
  const targetAt = (y: number) => {
    const list = blocks(), base = host()!.getBoundingClientRect().top;
    for (const block of list) {
      const rect = block.el.getBoundingClientRect();
      if (y < rect.top + rect.height / 2) return {target: block.index, top: rect.top - base};
    }
    const last = list[list.length - 1].el.getBoundingClientRect();
    return {target: editor.state.doc.childCount, top: last.bottom - base};
  };
  const move = (from: number, to: number, words: string) => {
    if (moveTopBlock(editor, from, to)) {
      setHovered(null);
      setMessage(words);
      requestAnimationFrame(() => editor.view.focus());
    }
  };
  return <>
    <button ref={handle} type="button" className="page-block-handle" style={{top}} data-dragging={drop ? 'true' : undefined}
      aria-label="Move block. Drag, or press the up and down arrow keys" title="Drag to move · Alt+Shift+↑/↓"
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
        setDrop(targetAt(event.clientY));
      }}
      onPointerMove={event => { if (dragging.current) setDrop(targetAt(event.clientY)); }}
      onPointerUp={event => {
        if (!dragging.current) return;
        dragging.current = false;
        const result = targetAt(event.clientY);
        setDrop(null);
        move(index, result.target, 'Block moved');
      }}
      onPointerCancel={() => { dragging.current = false; setDrop(null); }}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const up = event.key === 'ArrowUp';
        const to = up ? index - 1 : index + 2;
        if (up ? index === 0 : index >= editor.state.doc.childCount - 1) { setMessage(up ? 'Already the first block' : 'Already the last block'); return; }
        if (moveTopBlock(editor, index, to)) {
          const next = up ? index - 1 : index + 1;
          setHovered(next);
          setMessage(up ? 'Block moved up' : 'Block moved down');
        }
      }}><GripVertical size={16}/></button>
    {drop && <div className="page-drop-indicator" style={{top: drop.top}} aria-hidden="true"/>}
    <span className="page-sr-only" role="status" aria-live="polite">{message}</span>
  </>;
}
