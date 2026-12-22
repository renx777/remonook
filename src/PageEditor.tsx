import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, FormEvent, ReactNode} from 'react';
import {autoUpdate, computePosition, flip, offset, shift, size} from '@floating-ui/react-dom';
import {PageCommands} from './PageCommands';
import {PageSelection} from './PageSelection';
import {Scan,Minimize,ChevronsDown,ChevronsUp} from 'lucide-react';
import {Editor, type JSONContent} from '@tiptap/core';
import {Markdown} from '@tiptap/markdown';
import {NodeSelection} from '@tiptap/pm/state';
import {Bold, Italic, Underline, List, ListOrdered, ListTodo, Link2, Plus, Redo2, Undo2, BookOpen, Minus, Strikethrough, Code2, EyeOff, RemoveFormatting,
  TextAlignStart, TextAlignCenter, TextAlignEnd, ListIndentIncrease, ListIndentDecrease, ArrowUp, ArrowDown} from 'lucide-react';
import {accountLocalKey, download, type Node} from './data';
import {pageBlockWords,pageFontSizes} from './pages.mjs';
import {FormattingPalette} from './FormattingPalette';
import {RoughAnnotationPicker} from './RoughAnnotationPicker';
import {pageContentExtensions, MAX_INDENT} from './page-blocks';
import {PageMarkdownInput} from './page-markdown-input';
import {pastePlan} from './page-markdown.mjs';
import {safeLink} from './media.mjs';
import {PageContextBar, PageBlockHandle} from './PageBlockTools';
import {findPagePassage, pagePassage, MAX_PAGE_PASSAGE} from './page-passages.mjs';
import {PagePassageDecoration, pagePassageKey, pageRange, pageText} from './page-passage-decoration';

type Passage = NonNullable<ReturnType<typeof pagePassage>>;


type Props = {
  page: Node;
  body: Node;
  disabled: boolean;
  focusTitle: boolean;
  fontSize: number;
  defaultSize: number;
  onFontSize: (size: number) => void;
  onTitleFocused: () => void;
  readBody: () => string | undefined;
  onTitle: (title: string) => void;
  onBody: (markdown: string) => void;
  onImages: (files: File[]) => void;
  onFlashcard: (id: string, question: string, passage: Passage) => Promise<void>;
  sourcePassage?: Passage;
  onSourceOpened: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: (redo: boolean) => void;
  tools?: ReactNode;
  attachments?: ReactNode;
};

export default function PageEditor(props: Props) {
  const {page, body, disabled} = props;
  const host = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const pageRoot=useRef<HTMLElement>(null);
  const dock=useRef<HTMLDivElement>(null);
  const markdownInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const insert = useRef<HTMLDetailsElement>(null);
  const blockMenu = useRef<HTMLDetailsElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const [editor, setEditor] = useState<Editor|null>(null);
  const [, renderSelection] = useState(0);
  const [expandedTools,setExpandedTools]=useState(false);
  const [focusMode,setFocusMode]=useState(false);
  const [dismissed,setDismissed]=useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState<string|null>(null);
  const linkSelection = useRef<{from:number;to:number}|null>(null);
  const plainPaste = useRef(false);
  const [card, setCard] = useState<{id:string; question:string; passage:Passage}|null>(null);
  const [savingCard, setSavingCard] = useState(false);
  const [sourceNotice, setSourceNotice] = useState('');
  const zoomKey = accountLocalKey('remo-page-zoom');
  const [zoom, setZoom] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(zoomKey));
      return saved >= 80 && saved <= 160 ? saved : 100;
    } catch { return 100; }
  });
  const changeZoom = (value: number) => {
    const next = Math.max(80, Math.min(160, value));
    setZoom(next);
    try { localStorage.setItem(zoomKey, String(next)); } catch {}
  };

  useLayoutEffect(()=>{
    const el=title.current!, root=pageRoot.current!, bar=dock.current!;
    const resize=()=>{
      el.style.height='auto';
      el.style.height=el.scrollHeight+'px';
      root.style.setProperty('--page-toolbar-height',bar.offsetHeight+'px');
    };
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(root);observer.observe(bar);
    return ()=>observer.disconnect();
  },[page.text,zoom]);

  // Position all three menus against the visible viewport, including narrow panes.
  useEffect(()=>{
    const root=pageRoot.current!;
    let cleanup: (()=>void)|undefined;
    let active:HTMLDetailsElement|null=null;
    const toggle=(event:Event)=>{
      const menu=event.target as HTMLDetailsElement;
      if(!menu.matches('details.page-popover'))return;
      if(!menu.open){if(active===menu){cleanup?.();active=null;}return;}
      if(active&&active!==menu)active.open=false;
      cleanup?.();active=menu;
      const trigger=menu.querySelector('summary')!, box=menu.querySelector<HTMLElement>('.page-popover-menu')!;
      cleanup=autoUpdate(trigger,box,async()=>{
        const pos=await computePosition(trigger,box,{strategy:'fixed',placement:'bottom-start',
          middleware:[offset(5),flip({padding:8}),shift({padding:8}),size({padding:8,apply({availableHeight}){
            box.style.maxHeight=Math.max(0,availableHeight)+'px';
          }})]});
        if(active===menu)Object.assign(box.style,{left:pos.x+'px',top:pos.y+'px'});
      });
    };
    const dismiss=(event:PointerEvent)=>{if(active&&!active.contains(event.target as globalThis.Node))active.open=false;};
    root.addEventListener('toggle',toggle,true);
    document.addEventListener('pointerdown',dismiss);
    return ()=>{cleanup?.();root.removeEventListener('toggle',toggle,true);document.removeEventListener('pointerdown',dismiss);};
  },[]);

  const formOpen=link!==null?'link':card?'card':null;
  useLayoutEffect(()=>{
    if(formOpen)dock.current?.querySelector<HTMLInputElement>('form input')?.focus({preventScroll:true});
  },[formOpen]);
  const closeForm=()=>{
    setLink(null);setCard(null);setError('');
    editor?.view.dom.focus({preventScroll:true});
  };

  useLayoutEffect(() => {
    if (!host.current) return;
    const instance: Editor = new Editor({
      element: host.current,
      extensions: [
        ...pageContentExtensions(),
        Markdown.configure({markedOptions: {gfm: true}}),
        PageMarkdownInput,
        PagePassageDecoration,
      ],
      content: latest.current.body.text,
      contentType: 'markdown',
      editable: !latest.current.disabled,
      editorProps: {
        attributes: {'aria-label': 'Page content', role: 'textbox', 'aria-multiline': 'true', class: 'page-prose', spellcheck: 'true'},
        handleKeyDown: (view, event) => {
          if(event.key==='Escape'&&!event.isComposing){
            if(!view.state.selection.empty){setDismissed(true);return true;}
            setFocusMode(false);
          }
          // Ctrl/⌘+Shift+V pastes Markdown source literally.
          plainPaste.current = !event.isComposing && event.shiftKey && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v';
          const {empty, $from} = view.state.selection;
          if (!event.isComposing && event.key === '/' && empty && !$from.parent.content.size && $from.parent.type.name==='paragraph' && insert.current) {
            insert.current.open = true;
            insert.current.querySelector('input')?.focus({preventScroll:true});
            return true;
          }
          if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return false;
          event.preventDefault();
          latest.current.onUndo(event.shiftKey);
          return true;
        },
        handlePaste: (view, event): boolean => {
          const plain = plainPaste.current;
          plainPaste.current = false;
          if (latest.current.disabled) return false;
          const data = event.clipboardData;
          const imageFiles = Array.from(data?.files || []).filter(file => file.type.startsWith('image/'));
          if (imageFiles.length) {
            latest.current.onImages(imageFiles);
            return true;
          }
          const {$from} = view.state.selection;
          const plan = pastePlan({text: data?.getData('text/plain') || '', html: data?.getData('text/html') || '', plain,
            inCode: Boolean($from.parent.type.spec.code) || $from.marks().some(mark => mark.type.name === 'code')});
          if (plan.kind === 'default' || !instance.markdown) return false;
          event.preventDefault();
          // Text typed after the paste keeps the formatting it had before, not the pasted text's last mark.
          const marks = view.state.storedMarks || $from.marks();
          const inline = (content: JSONContent[]) => {
            if (!instance.commands.insertContent(content)) return false;
            instance.view.dispatch(instance.state.tr.setStoredMarks(marks));
            return true;
          };
          if (plan.kind === 'literal') {
            // Inserted as content, so the editor's own **bold**-style paste rules don't run.
            const lines = plan.text.split('\n');
            return inline(lines.length === 1 ? [{type: 'text', text: plan.text}]
              : lines.map((line: string) => ({type: 'paragraph', content: line ? [{type: 'text', text: line}] : []})));
          }
          // One pasted line joins the current paragraph instead of splitting it.
          const blocks = instance.markdown.parse(plan.markdown).content || [];
          return inline(blocks.length === 1 && blocks[0].type === 'paragraph' ? blocks[0].content || [] : blocks);
        },
        handleDrop: (_view, event) => {
          const imageFiles = Array.from(event.dataTransfer?.files || []).filter(file => file.type.startsWith('image/'));
          if (!imageFiles.length || latest.current.disabled) return false;
          latest.current.onImages(imageFiles);
          return true;
        },
        handleDOMEvents: {
          compositionstart: view => {view.dom.dataset.composing = 'true'; return false;},
          compositionend: view => {delete view.dom.dataset.composing; return false;},
        },
      },
      onUpdate: ({editor}) => latest.current.onBody(editor.isEmpty ? '' : editor.getMarkdown()),
      onSelectionUpdate:()=>setDismissed(false),
      onTransaction: () => renderSelection(value => value + 1),
    });
    setEditor(instance);
    if (latest.current.focusTitle) {
      title.current?.focus();
      title.current?.select();
      latest.current.onTitleFocused();
    }
    return () => { instance.destroy(); };
  }, [body.id]);

  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  // Follow the stored body (undo, redo, sync). The view can render lazily while typing, so the rendered
  // body.text may lag behind the store; compare against the stored text and re-check whenever the body node
  // changes. Otherwise an undo back to the last rendered text would leave the editor showing the newer version.
  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.view.composing) return;
    const stored = latest.current.readBody() ?? body.text;
    const markdown = editor.isEmpty ? '' : editor.getMarkdown();
    if (markdown === stored) return;
    const {from, to} = editor.state.selection;
    editor.commands.setContent(stored, {contentType: 'markdown', emitUpdate: false});
    if (editor.isFocused && editor.state.doc.content.size > 1) {
      const end = editor.state.doc.content.size - 1;
      editor.commands.setTextSelection({from: Math.min(from, end), to: Math.min(to, end)});
    }
  }, [editor, body]);

  useEffect(() => {
    if (!editor || editor.isDestroyed || !props.sourcePassage) return;
    const doc = editor.state.doc;
    const match = findPagePassage(pageText(doc), props.sourcePassage);
    if (match) {
      editor.view.dispatch(editor.state.tr.setMeta(pagePassageKey, pageRange(doc, match.start, match.end)));
      setSourceNotice('');
      editor.view.dom.querySelector('.page-source-highlight')?.scrollIntoView({block: 'center'});
    } else {
      setSourceNotice('The original passage has changed or cannot be located in this page.');
      editor.view.dispatch(editor.state.tr.setMeta(pagePassageKey, null));
    }
    latest.current.onSourceOpened();
  }, [editor, props.sourcePassage]);

  const startCard = () => {
    if (!editor || disabled) return;
    const {doc, selection} = editor.state;
    const passage = pagePassage(pageText(doc), pageText(doc, selection.from).length, pageText(doc, selection.to).length);
    if (!passage) return;
    if (passage.exact.length > MAX_PAGE_PASSAGE) {
      setError('Select up to 4,000 characters for the answer.');
      return;
    }
    setLink(null);
    setError('');
    setCard({id: crypto.randomUUID(), question: '', passage});
  };
  const createCard = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled || !card?.question.trim() || savingCard) return;
    setError('');
    setSavingCard(true);
    try {
      const selection=editor?.state.selection;
      await props.onFlashcard(card.id, card.question, card.passage);
      // Leave the caret after the source so the next keystroke cannot replace it.
      if(editor&&!editor.isDestroyed&&selection?.eq(editor.state.selection)){
        editor.commands.setTextSelection(selection.to);
        editor.view.dom.focus({preventScroll:true});
      }
      setCard(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The flashcard could not be saved.');
    } finally {
      setSavingCard(false);
    }
  };

  const importMarkdown = async (file?: File) => {
    if (!file || !editor || disabled) return;
    setError('');
    try {
      if (file.size > 512 * 1024) throw Error('Choose a Markdown file under 512 KiB.');
      const markdown = await file.text();
      if (editor.isDestroyed || latest.current.disabled) return;
      if (!editor.chain().focus().insertContent(markdown, {contentType: 'markdown'}).run())
        throw Error('This Markdown could not be inserted.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This Markdown could not be opened.');
    }
  };
  const saveLink = (event: FormEvent) => {
    event.preventDefault();
    if (!editor || disabled || link === null || !linkSelection.current) return;
    const href = link.trim() ? safeLink(link.trim()) : null;
    if (link.trim() && !href) {setError('Enter a full URL beginning with https:// or http://.'); return;}
    const chain = editor.chain().focus(undefined,{scrollIntoView:false}).setTextSelection(linkSelection.current);
    if (!href) chain.extendMarkRange('link').unsetLink().run();
    else if (linkSelection.current.from === linkSelection.current.to && !editor.isActive('link'))
      chain.insertContent({type: 'text', text: href, marks: [{type: 'link', attrs: {href}}]}).run();
    else chain.extendMarkRange('link').setLink({href}).run();
    setLink(null);
    setError('');
  };
  const startLink = () => {
    if (!editor) return;
    linkSelection.current = {from: editor.state.selection.from, to: editor.state.selection.to};
    setCard(null);
    setLink(editor.getAttributes('link').href || '');
    setError('');
  };
  const doc=editor?.state.doc;
  const {headings,words}=useMemo(()=>{
    const headings: {text:string;level:number;position:number}[] = [];
    let words=0;
    doc?.descendants((node,position)=>{
      if(!node.isTextblock)return;
      const text=node.textBetween(0,node.content.size,' ',' ');
      words+=pageBlockWords(node,text);
      if(node.type.name==='heading'&&text.trim())headings.push({text,level:node.attrs.level,position});
      return false;
    });
    return {headings,words};
  },[doc]);
  const heading = editor?.isActive('heading', {level: 1}) ? '1'
    : editor?.isActive('heading', {level: 2}) ? '2' : editor?.isActive('heading', {level: 3}) ? '3' : 'paragraph';
  const toolbarDisabled = disabled || !editor;
  const blockAttr = (name: string) => {
    const parent = editor?.state.selection.$from.parent;
    return parent && (parent.type.name === 'paragraph' || parent.type.name === 'heading') ? parent.attrs[name] : undefined;
  };
  const action = (label: string, icon: ReactNode, command: () => void, pressed?: boolean, blocked = toolbarDisabled) =>
    <button type="button" disabled={blocked} aria-label={label} title={label} aria-pressed={pressed}
      onMouseDown={event => event.preventDefault()} onClick={command}>{icon}</button>;
  // Block menu actions close the menu like Insert does, so it never covers the text being changed.
  const blockAction = (label: string, icon: ReactNode, command: () => void, pressed?: boolean, blocked = toolbarDisabled) =>
    action(label, icon, () => {command(); if (blockMenu.current) blockMenu.current.open = false;}, pressed, blocked);

  return <section ref={pageRoot} className="document-page" data-focus={focusMode||undefined} onKeyDown={event=>{
    if(event.nativeEvent.isComposing)return;
    if(event.key==='Escape'&&formOpen&&!savingCard){event.preventDefault();event.stopPropagation();closeForm();}
    if(event.key==='Escape'&&(event.target as Element).closest('details.page-popover[open]')){
      event.preventDefault();event.stopPropagation();
      (event.target as Element).closest('details')!.open=false;
    }
  }} aria-label="Page" style={{'--page-zoom': zoom / 100, '--page-font-size': `${props.fontSize}px`} as CSSProperties}>
    <div className="document-page-sheet">
      <header className="document-page-heading">
        <textarea rows={1} className="document-page-title" aria-label="Page title" ref={title}
          placeholder="Untitled page" value={page.text} readOnly={disabled}
          onChange={event => props.onTitle(event.target.value.replace(/[\r\n]+/g,' '))}
          onKeyDown={event => {
            if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'&&!event.nativeEvent.isComposing){
              event.preventDefault();props.onUndo(event.shiftKey);return;
            }
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {event.preventDefault();editor?.commands.focus('start');}}}
          onCompositionStart={event => {event.currentTarget.dataset.composing = 'true';}}
          onCompositionEnd={event => {delete event.currentTarget.dataset.composing;}}/>
        {headings.length>0&&<details className="page-popover"><summary>Contents</summary>
          <div className="page-popover-menu">{headings.map(item =>
            <button type="button" key={item.position} style={{paddingInlineStart: 12 + (item.level - 1) * 12}}
              onClick={event => {
                event.currentTarget.closest('details')?.removeAttribute('open');
                const element = editor?.view.nodeDOM(item.position);
                if (element instanceof HTMLElement) element.scrollIntoView({block: 'start'});
              }}>{item.text}</button>)}</div>
        </details>}
        {props.tools}
        <span className="page-stats">{words.toLocaleString()} {words===1?'word':'words'}{words>0&&' · '+Math.ceil(words/220)+' min read'}</span>
        <div className="page-history-tools">
        {action('Undo page edit', <Undo2 size={16}/>, () => props.onUndo(false), undefined, disabled||!props.canUndo)}
        {action('Redo page edit', <Redo2 size={16}/>, () => props.onUndo(true), undefined, disabled||!props.canRedo)}
        </div>
        <div className="page-zoom" role="group" aria-label="Page zoom">
          {action('Zoom out', <Minus size={15}/>, () => changeZoom(zoom - 10), undefined, zoom <= 80)}
          {action('Reset page zoom', <span>{zoom}%</span>, () => changeZoom(100))}
          {action('Zoom in', <Plus size={15}/>, () => changeZoom(zoom + 10), undefined, zoom >= 160)}
        </div>
      </header>
      <div className="page-dock" ref={dock}>
      <div className="page-tool-strip" data-expanded={expandedTools||undefined}>
      <div className="document-page-toolbar" role="toolbar" aria-label="Page formatting">
        {action(focusMode?'Exit focus mode':'Focus mode',focusMode?<Minimize size={16}/>:<Scan size={16}/>,()=>{
          setExpandedTools(false);setFocusMode(!focusMode);
          editor?.view.dom.focus({preventScroll:true});
        },focusMode,false)}
        <PageCommands menu={insert} disabled={toolbarDisabled} editor={editor} link={startLink}
          attach={()=>imageInput.current?.click()} load={()=>markdownInput.current?.click()} save={()=>{
              if(!editor)return;
              const name = page.text.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 100) || 'Untitled page';
              download(new Blob([editor?.getMarkdown() || ''], {type:'text/markdown;charset=utf-8'}), name+'.md');
          }}/>
        <select aria-label="Paragraph style" value={heading} disabled={toolbarDisabled} onChange={event => {
          const value = event.target.value;
          if (value==='paragraph') editor?.chain().focus().setParagraph().run();
          else editor?.chain().focus().setHeading({level: Number(value) as 1|2|3}).run();
        }}>
          <option value="paragraph">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
        </select>
        <select aria-label="Page font size" title="Page font size" value={props.fontSize} disabled={disabled}
          onChange={event => props.onFontSize(Number(event.target.value))}>
          <option value="0">Default ({props.defaultSize} px)</option>
          {pageFontSizes.map(size => <option key={size} value={size}>{size} px</option>)}
        </select>
        {action('Bold', <Bold size={16}/>, () => editor?.chain().focus().toggleBold().run(), editor?.isActive('bold'))}
        {action('Italic', <Italic size={16}/>, () => editor?.chain().focus().toggleItalic().run(), editor?.isActive('italic'))}
        {action('Underline', <Underline size={16}/>, () => editor?.chain().focus().toggleUnderline().run(), editor?.isActive('underline'))}
        {action('Strikethrough', <Strikethrough size={16}/>, () => editor?.chain().focus().toggleStrike().run(), editor?.isActive('strike'))}
        {action('Inline code', <Code2 size={16}/>, () => editor?.chain().focus().toggleCode().run(), editor?.isActive('code'))}
        {action('Mask text', <EyeOff size={16}/>, () => editor?.chain().focus().toggleMark('remoMask').run(), editor?.isActive('remoMask'))}
        <FormattingPalette editor={editor} disabled={toolbarDisabled} allowCaret/>
        <FormattingPalette editor={editor} disabled={toolbarDisabled} mode="highlight" allowCaret/>
        <RoughAnnotationPicker editor={editor} disabled={toolbarDisabled}/>
        {action('Clear formatting', <RemoveFormatting size={16}/>, () => editor?.chain().focus().unsetAllMarks().run())}
        <span className="page-toolbar-separator" aria-hidden="true"/>
        {action('Bulleted list', <List size={16}/>, () => editor?.chain().focus().toggleBulletList().run(), editor?.isActive('bulletList'))}
        {action('Numbered list', <ListOrdered size={16}/>, () => editor?.chain().focus().toggleOrderedList().run(), editor?.isActive('orderedList'))}
        {action('Checklist', <ListTodo size={16}/>, () => editor?.chain().focus().toggleTaskList().run(), editor?.isActive('taskList'))}
        <details className="page-popover page-block-menu" ref={blockMenu}>
          <summary aria-label="Block layout" title="Alignment, indent and order"><TextAlignStart size={16}/></summary>
          <div className="page-popover-menu" role="group" aria-label="Block layout">
            {blockAction('Align left', <TextAlignStart size={16}/>, () => editor?.chain().focus().setBlockAlign(null).run(), !!editor&&!blockAttr('textAlign'))}
            {blockAction('Align center', <TextAlignCenter size={16}/>, () => editor?.chain().focus().setBlockAlign('center').run(), blockAttr('textAlign')==='center')}
            {blockAction('Align right', <TextAlignEnd size={16}/>, () => editor?.chain().focus().setBlockAlign('right').run(), blockAttr('textAlign')==='right')}
            {blockAction('Decrease indent', <ListIndentDecrease size={16}/>, () => editor?.chain().focus().changeIndent(-1).run(), undefined, toolbarDisabled||!blockAttr('indent'))}
            {blockAction('Increase indent', <ListIndentIncrease size={16}/>, () => editor?.chain().focus().changeIndent(1).run(), undefined, toolbarDisabled||Number(blockAttr('indent')||0)>=MAX_INDENT)}
            {blockAction('Move block up', <ArrowUp size={16}/>, () => editor?.chain().focus().moveBlock(-1).run(), undefined, toolbarDisabled||!editor?.can().moveBlock(-1))}
            {blockAction('Move block down', <ArrowDown size={16}/>, () => editor?.chain().focus().moveBlock(1).run(), undefined, toolbarDisabled||!editor?.can().moveBlock(1))}
          </div>
        </details>
        {action('Link', <Link2 size={16}/>, startLink)}
        {action('Create flashcard from selection', <BookOpen size={16}/>, startCard, undefined,
          toolbarDisabled || !!card || !editor || editor.state.selection.empty)}
      </div>
      {!focusMode&&<button className="page-tools-expand" type="button"
        aria-expanded={expandedTools} aria-label={expandedTools?'Collapse formatting tools':'Show all formatting tools'}
        title={expandedTools?'Collapse formatting tools':'Show all formatting tools'}
        onMouseDown={event=>event.preventDefault()} onClick={()=>setExpandedTools(!expandedTools)}>
        {expandedTools?<ChevronsUp size={16}/>:<ChevronsDown size={16}/>}
      </button>}
      </div>
      {editor&&!focusMode&&<PageContextBar editor={editor} disabled={toolbarDisabled}/>}
      {link!==null&&<form onSubmit={saveLink} className="page-link-form">
        <input type="url" aria-label="Link address" placeholder="https://" value={link} onChange={e=>setLink(e.target.value)}/>
        <button type="submit">Apply</button><button type="button" onClick={closeForm}>Cancel</button>
      </form>}
      {card&&<form onSubmit={createCard} className="page-card-form" aria-label="Create flashcard">
        <label>Question<input maxLength={600} required value={card.question} disabled={savingCard}
          onChange={event=>setCard({...card, question:event.target.value})}/></label>
        <div><span>Answer</span><blockquote>{card.passage.exact}</blockquote></div>
        <div className="page-card-actions">
          <button type="button" disabled={savingCard} onClick={closeForm}>Cancel</button>
          <button className="primary" type="submit" disabled={disabled||savingCard||!card.question.trim()}>{savingCard?'Saving…':'Add flashcard'}</button>
        </div>
      </form>}
      {error&&<p className="page-error" role="alert">{error}</p>}
      </div>
      {sourceNotice&&<p className="page-source-notice" role="status">{sourceNotice}</p>}
      <div className="page-body" data-empty={!body.text || undefined}>
        <div ref={host}/>
        {editor&&!disabled&&<PageBlockHandle editor={editor}/>}
      </div>
      {editor&&!editor.isDestroyed&&!disabled&&!dismissed&&!formOpen&&!editor.state.selection.empty&&!(editor.state.selection instanceof NodeSelection)&&
        <PageSelection editor={editor} link={startLink} card={startCard}/>}
      {props.attachments}
      <input ref={markdownInput} type="file" accept=".md,.markdown,text/markdown,text/plain" hidden onChange={event => {void importMarkdown(event.target.files?.[0]);event.target.value='';}}/>
      <input ref={imageInput} type="file" accept="image/*" multiple hidden onChange={event => {if (event.target.files?.length) props.onImages(Array.from(event.target.files));event.target.value='';}}/>
    </div>
  </section>;
}
