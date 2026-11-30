import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {DndContext,closestCenter,PointerSensor,KeyboardSensor,useSensor,useSensors} from '@dnd-kit/core';
import {SortableContext,useSortable,rectSortingStrategy,sortableKeyboardCoordinates} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {Pin,PinOff,Archive,ArchiveRestore,GripVertical,Palette,ArrowUp,ArrowDown,Plus,Search,ExternalLink,X,Check,ImagePlus,Copy} from 'lucide-react';
import {pinnedNotes,pinPresentation,pinBranch,pinTitle,patchPin,setPinned,reorderPin,PINBOARD_COLORS} from './pinboard.mjs';
import {RichRead} from './editor';
import {marks,encode} from './domain.mjs';
import {readTable} from './table.mjs';
import {EmojiText} from './AnimatedEmoji';
import {tagsInText,bulletTagStyle} from './tags.mjs';
import {notePath} from './relations.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {useImageUrl} from './ImageTools';
import {useInfiniteLimit} from './useInfiniteLimit';
import {useBackClose} from './back-stack';
import {useRememberedState,useRememberedScroll} from './ViewMemory';
import {accountLocalKey,type Node,type Workspace} from './data';
import './pinboard.css';

type Draft={id:string;title:string;body:string;checklist:boolean};
type Props={saveError?:string;doc:Workspace;assets:Map<string,Blob>;disabled:boolean;onChange:(update:(doc:Workspace)=>Workspace)=>void;onOpen:(id:string)=>void;onEditEnd:()=>void;renderEditor:(id:string)=>ReactNode;onCreate:(draft:Draft,files:File[])=>Promise<string>;onToggle:(id:string)=>void};
const emptyDraft=():Draft=>({id:crypto.randomUUID(),title:'',body:'',checklist:false});
function PinDialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),latest=useRef(onClose);latest.current=onClose;
 useBackClose(true,()=>latest.current());
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null,el=ref.current!;if(el.showModal)el.showModal();else el.setAttribute('open','');(el.querySelector<HTMLInputElement>('.pin-new-form>input')||el.querySelector<HTMLButtonElement>('[aria-label="Close note"]'))?.focus({preventScroll:true});return()=>{if(el.open&&el.close)el.close();if(previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 return <dialog ref={ref} className="pin-dialog" aria-label={title} onCancel={e=>{e.preventDefault();latest.current();}}><header><span>{title}</span><button type="button" aria-label="Close note" onClick={onClose}><X size={18}/></button></header>{children}</dialog>;
}
// Card previews stay bounded and passive. Full tables, code and masked content remain in the editor.
function PinPreview({node}:{node:Node}){
 const text=node.text.slice(0,600),ranges=marks(node.formatting,node.text.length).filter((m:any)=>m.start<text.length).map((m:any)=>({...m,end:Math.min(m.end,text.length)}));
 let safe=text;for(const m of ranges.filter((m:any)=>m.style==='MASK'))safe=safe.slice(0,m.start)+'•'.repeat(m.end-m.start)+safe.slice(m.end);
 if(node.codeLanguage||readTable(text))return <EmojiText text={safe}/>;
 return <RichRead node={{...node,text:safe,formatting:encode(ranges.filter((m:any)=>m.style!=='MASK')),codeLanguage:'',blockStyle:undefined}} literal connected={false}/>;
}
function ColourPicker({value,onChange,disabled}:{value:string;onChange:(color:string)=>void;disabled:boolean}){
 return <details className="pin-colours"><summary aria-label="Card colour" title="Card colour"><Palette size={17}/></summary><div role="group" aria-label="Card colours">{['',...PINBOARD_COLORS].map(color=><button type="button" key={color} disabled={disabled} data-bullet-color={color||undefined} className="pin-colour" aria-label={color?color[0].toUpperCase()+color.slice(1)+' card':'Default card'} aria-pressed={value===color} onClick={()=>onChange(color)}>{value===color&&<Check size={14}/>}</button>)}</div></details>;
}
function Card({node,doc,assets,disabled,onChange,onOpen,onToggle,index,total,filtered,onMove}:{node:Node;doc:Workspace;assets:Map<string,Blob>;disabled:boolean;onChange:Props['onChange'];onOpen:()=>void;onToggle:Props['onToggle'];index:number;total:number;filtered:boolean;onMove:(direction:number)=>void}){
 const sortable=useSortable({id:node.id,disabled:disabled||filtered}),body=useRef<HTMLDivElement>(null),[span,setSpan]=useState(()=>40+Math.min(8,pinBranch(doc,node.id).length)*10);
 const rows=useMemo<{node:Node;depth:number}[]>(()=>pinBranch(doc,node.id),[doc.tables.bullets,node.id]);
 const preview=rows.filter(row=>row.depth<2).slice(0,8),presentation=pinPresentation(doc,node.id),title=pinTitle(node),idx=useMemo(()=>snapshotIndex(doc.tables.bullets),[doc.tables.bullets]);
 const media=useMemo(()=>{const ids=new Set([node.id,...rows.map(row=>row.node.mirrorSourceId||row.node.id)]);return doc.tables.media.filter(item=>ids.has(item.bulletId)&&String(item.mimeType).startsWith('image/'));},[doc.tables.media,node.id,rows]);
 const image=media[0],blob=image?assets.get('media/'+image.fileName):undefined,url=useImageUrl(image||{},blob);
 const labels=tagsInText(node.text).filter(t=>t.key!=='pin'&&!t.key.startsWith('pin/')).slice(0,4);
 useLayoutEffect(()=>{const el=body.current;if(!el)return;let frame=0;const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setSpan(Math.max(1,Math.ceil((el.getBoundingClientRect().height+16)/4))));};update();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);observer?.observe(el);return()=>{observer?.disconnect();cancelAnimationFrame(frame);};},[]);
 const change=(update:(d:Workspace)=>Workspace)=>{if(!disabled)onChange(update);};
 return <article ref={sortable.setNodeRef} className={'pin-card-wrap'+(sortable.isDragging?' is-dragging':'')} data-pin-id={node.id} style={{gridRowEnd:'span '+span,transform:CSS.Transform.toString(sortable.transform),transition:sortable.transition,zIndex:sortable.isDragging?4:undefined}}>
 <div ref={body} className={"pin-card "+(bulletTagStyle(node.text)?.classes||'')} data-bullet-color={presentation.color||undefined}>
  {url&&<button type="button" className="pin-cover" onClick={onOpen} aria-label={'Open images in '+(title.text.trim()||'Untitled note')}><img src={url} alt={image.credit||'Note image'} loading="lazy"/>{media.length>1&&<span>+{media.length-1}</span>}</button>}
  <div className="pin-card-content"><button className="pin-heading" type="button" onClick={onOpen} aria-label={'Edit '+(title.text.trim()||'Untitled note')}><PinPreview node={{...node,...title}}/>{!title.text.trim()&&<span>Untitled note</span>}</button>
   <div className="pin-preview">{preview.map(({node:child,depth})=><div className={"pin-preview-row "+(bulletTagStyle(child.text)?.classes||'')} key={child.id} style={{paddingInlineStart:depth*14}}>
    {(child.taskState==='TODO'||child.taskState==='DONE'||bulletTagStyle(child.text)?.checkbox)?<label className="pin-check"><input type="checkbox" disabled={disabled} aria-label={'Complete '+child.text} checked={child.taskState==='DONE'||!!bulletTagStyle(child.text)?.checkbox?.done} onChange={()=>onToggle(child.id)}/></label>:<span className="pin-preview-marker" aria-hidden="true">{child.listType==='ORDERED'?(idx.children.get(child.parentId)||[]).filter((n:Node)=>n.listType==='ORDERED').findIndex((n:Node)=>n.id===child.id)+1+'.':child.listType==='NONE'?'':'•'}</span>}
    <button type="button" className={child.taskState==='DONE'?'is-done':''} onClick={onOpen}><PinPreview node={child}/>{!child.text&&<span className="pin-muted">Empty bullet</span>}</button>
   </div>)}</div>
   {rows.length>preview.length&&<button type="button" className="pin-more" onClick={onOpen}>+{rows.length-preview.length} more {rows.length-preview.length===1?'bullet':'bullets'}</button>}
   {!!labels.length&&<div className="pin-labels">{labels.map(tag=><span key={tag.start}>{tag.raw}</span>)}</div>}
  </div>
  <footer><span className="pin-source" title={notePath(doc.tables.bullets,node.parentId,idx)}><EmojiText text={idx.byId.get(node.parentId)?.text||'My notes'}/></span><div className="pin-card-actions">
   <button type="button" aria-label="Unpin note" title="Unpin from Pinboard" disabled={disabled} onClick={()=>change(d=>setPinned(d,node.id,false))}><PinOff size={16}/></button>
   <ColourPicker disabled={disabled} value={presentation.color} onChange={color=>change(d=>patchPin(d,node.id,{color}))}/>
   <button type="button" aria-label={presentation.archived?'Restore card':'Archive card'} title={presentation.archived?'Restore card':'Archive card'} disabled={disabled} onClick={()=>change(d=>patchPin(d,node.id,{archived:!presentation.archived}))}>{presentation.archived?<ArchiveRestore size={17}/>:<Archive size={17}/>}</button>
   {!presentation.archived&&<details className="pin-move"><summary aria-label="Move card" title="Move card"><ArrowUp size={16}/></summary><div><button type="button" disabled={disabled||filtered||index===0} onClick={()=>onMove(-1)}>Move earlier</button><button type="button" disabled={disabled||filtered||index===total-1} onClick={()=>onMove(1)}>Move later</button></div></details>}
   {!presentation.archived&&<button type="button" className="pin-drag" ref={sortable.setActivatorNodeRef} {...sortable.attributes} {...sortable.listeners} disabled={disabled||filtered} aria-label={'Reorder '+title.text.trim()} title="Space to pick up, arrows to move, Space to drop"><GripVertical size={16}/></button>}
  </div></footer>
 </div></article>;
}
export function Pinboard(p:Props){
 const owner=accountLocalKey('pinboard-draft'),[draft,setDraft]=useState<Draft>(()=>{try{const saved=JSON.parse(localStorage.getItem(owner)||'null');if(saved&&typeof saved.id==='string'&&typeof saved.title==='string'&&typeof saved.body==='string')return {...saved,checklist:saved.checklist===true};}catch{}return emptyDraft();});
 const [query,setQuery]=useRememberedState('pinboard:query',''),[tag,setTag]=useRememberedState('pinboard:tag',''),[archive,setArchive]=useRememberedState('pinboard:archive',false);
 const [target,setTarget]=useState<string|null>(null),[compose,setCompose]=useState(false),[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[help,setHelp]=useState(false),[limit,setLimit]=useState(24),[announcement,setAnnouncement]=useState('');
 const saving=useRef(false),lastBranch=useRef(''),scroll=useRememberedScroll('pinboard:scroll:'+archive+':'+query+':'+tag);
 const all=useMemo<Node[]>(()=>pinnedNotes(p.doc),[p.doc.tables.bullets,p.doc.web.pinboard,p.doc.web.noteTimes]),idx=useMemo(()=>snapshotIndex(p.doc.tables.bullets),[p.doc.tables.bullets]);
 const labels=useMemo<string[]>(()=>[...new Set(all.flatMap(n=>tagsInText(n.text).filter(t=>t.key!=='pin'&&!t.key.startsWith('pin/')).map(t=>String(t.key))))].sort(),[all]);
 const matches=useMemo<Node[]>(()=>{const q=query.trim().toLocaleLowerCase();return all.filter(n=>pinPresentation(p.doc,n.id).archived===archive&&(!tag||tagsInText(n.text).some(t=>t.key===tag))&&(!q||[n,...pinBranch(p.doc,n.id).map(r=>r.node)].some(row=>row.text.toLocaleLowerCase().includes(q))));},[all,p.doc.web.pinboard,archive,query,tag,p.doc.tables.bullets]);
 const filtered=archive||!!query.trim()||!!tag,shown=matches.slice(0,limit),sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 const more=useInfiniteLimit(matches.length>limit,limit,()=>setLimit(n=>Math.min(matches.length,n+24)),400);
 const change=(update:(d:Workspace)=>Workspace)=>{setError('');try{p.onChange(update);}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const close=()=>{p.onEditEnd();setTarget(null);};
 const selected=target?idx.byId.get(target):null;
 if(selected)lastBranch.current=[selected,...pinBranch(p.doc,selected.id).map(r=>r.node)].map(n=>n.text).join('\n');
 useEffect(()=>{try{if(draft.title||draft.body)localStorage.setItem(owner,JSON.stringify(draft));else localStorage.removeItem(owner);}catch{setError('Draft recovery is unavailable on this device. Keep this note open until it is saved.');}},[owner,draft]);
 useEffect(()=>{setLimit(24);},[query,tag,archive]);
 const create=async()=>{
  if(saving.current||p.disabled)return;setError('');saving.current=true;setBusy(true);
  try{const id=await p.onCreate(draft,files);try{localStorage.removeItem(owner);}catch{setError('Note saved. This browser could not clear its local draft.');}setDraft(emptyDraft());setFiles([]);setCompose(false);setTarget(id);setArchive(false);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{saving.current=false;setBusy(false);}
 };
 const reorder=(id:string,targetId:string,after=false)=>{if(filtered)return;change(doc=>reorderPin(doc,id,targetId,after));setAnnouncement('Card moved');};
 return <section className="pinboard" aria-label="Pinboard" ref={scroll}>
  <header className="pinboard-heading"><div><span className="rn-label">A little room for what matters</span><h1>Pinboard</h1></div><button type="button" className="pin-help" aria-label="How Pinboard works" onClick={()=>setHelp(!help)}>How it works</button></header>
  <div className="pinboard-compose"><button type="button" disabled={p.disabled} onClick={()=>{setCompose(true);setError('');}}><Plus size={19}/>{draft.title||draft.body?'Resume note draft…':'Take a note…'}</button><Pin size={18} aria-hidden="true"/></div>
  {help&&<aside className="pin-help-panel"><strong>Your notes, kept close.</strong><p>Pin any bullet with #pin or its action menu. Its children appear with it. Open a card to edit the original branch. New cards start in Inbox. Archive hides a card and its sidebar shortcut; Unpin removes #pin and keeps your note.</p></aside>}
  <div className="pinboard-tools"><div className="pin-tabs" role="group" aria-label="Pinboard section"><button type="button" aria-pressed={!archive} onClick={()=>setArchive(false)}><Pin size={15}/>Pinned <span>{all.filter(n=>!pinPresentation(p.doc,n.id).archived).length}</span></button><button type="button" aria-pressed={archive} onClick={()=>setArchive(true)}><Archive size={15}/>Archive</button></div><label className="pin-search"><Search size={17}/><input type="search" aria-label="Search pinned notes" placeholder="Find a note…" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter pinned notes by tag" value={tag} onChange={e=>setTag(e.target.value)}><option value="">All tags</option>{labels.map(label=><option key={label} value={label}>#{label}</option>)}</select></div>
  {filtered&&!archive&&<p className="pin-reorder-hint">Clear search and tag filters to reorder cards.</p>}
  {error&&<p role="alert" className="pin-error">{error}</p>}
  {!matches.length&&<div className="pin-empty"><Pin size={30}/><h2>{query||tag?'No matching notes':archive?'Nothing archived':'Keep something close'}</h2><p>{query||tag?'Try another word or clear your filters.':archive?'Archived cards stay in their original notes.':'Pin a bullet and its children from any note, or create a card here.'}</p></div>}
  <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={{screenReaderInstructions:{draggable:'Press Space to pick up a card, use arrows to move, Space to drop, or Escape to cancel.'}}} onDragEnd={({active,over})=>{if(over&&active.id!==over.id){const a=matches.findIndex(n=>n.id===active.id),b=matches.findIndex(n=>n.id===over.id);reorder(String(active.id),String(over.id),a<b);}}}>
   <SortableContext items={shown.map(n=>n.id)} strategy={rectSortingStrategy}><div className="pin-grid">{shown.map((node,i)=><Card key={node.id} {...p} node={node} index={i} total={matches.length} filtered={filtered} onChange={change} onOpen={()=>{p.onEditEnd();setTarget(node.id);}} onMove={direction=>{const other=matches[i+direction];if(other)reorder(node.id,other.id,direction>0);}}/>)}</div></SortableContext>
  </DndContext>
  {matches.length>limit&&<button type="button" className="pin-load-more" ref={el=>{more.current=el;}} onClick={()=>setLimit(n=>n+24)}>Show more notes</button>}
  <span className="sr-only" role="status">{announcement}</span>
  {target&&<PinDialog title="Pinned note" onClose={close}>{selected?<><div className="pin-editor-actions"><span>{notePath(p.doc.tables.bullets,selected.parentId,idx)}</span><button type="button" onClick={()=>{close();p.onOpen(target);}}><ExternalLink size={15}/>Open original</button></div>{p.saveError&&<p role="alert" className="pin-error pin-save-error">{p.saveError} Your changes remain on this device. Close this note to review saving in Account settings.</p>}{p.renderEditor(target)}<footer className="pin-editor-footer"><span>Changes save to the original note</span><button type="button" onClick={close}>Done</button></footer></>:<div className="pin-missing"><h2>The source note is unavailable</h2><p>It may have moved to Trash. Your last available text is kept here for copying.</p><textarea aria-label="Recovered note text" readOnly value={lastBranch.current}/><button type="button" onClick={()=>{void navigator.clipboard?.writeText(lastBranch.current).catch(()=>setError('Select and copy the text normally.'));}}><Copy size={16}/>Copy text</button></div>}</PinDialog>}
  {compose&&<PinDialog title="New pinned note" onClose={()=>{if(!busy){if(draft.title.trim()||draft.body.trim()||files.length)void create();else setCompose(false);}}}><form className="pin-new-form" onSubmit={e=>{e.preventDefault();void create();}}>
   <input autoFocus aria-label="Note title" placeholder="Title" value={draft.title} disabled={busy} onChange={e=>setDraft({...draft,title:e.target.value})}/>
   <textarea aria-label="Note text" placeholder={draft.checklist?'One item per line…':'Take a note…'} value={draft.body} disabled={busy} onChange={e=>setDraft({...draft,body:e.target.value})}/>
   <div className="pin-new-options"><label><input type="checkbox" checked={draft.checklist} disabled={busy} onChange={e=>setDraft({...draft,checklist:e.target.checked})}/>Checklist</label><label className="pin-add-images"><ImagePlus size={17}/>Add images<input type="file" accept="image/*" multiple disabled={busy} onChange={e=>setFiles([...files,...Array.from(e.target.files||[])])}/></label></div>
   {!!files.length&&<p>{files.length} {files.length===1?'image':'images'} selected · Keep this note open until saved</p>}
   {(error||p.saveError)&&<p role="alert" className="pin-error">{error||p.saveError}</p>}
   <footer><span>Saved in Inbox · pinned here</span><button type="button" disabled={busy} onClick={()=>setCompose(false)}>Keep draft</button><button type="submit" className="pin-primary" disabled={busy||p.disabled||(!draft.title.trim()&&!draft.body.trim()&&!files.length)}>{busy?'Saving…':'Add note'}</button></footer>
  </form></PinDialog>}
 </section>;
}
