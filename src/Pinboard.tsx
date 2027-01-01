import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {DndContext,closestCenter,PointerSensor,KeyboardSensor,useSensor,useSensors} from '@dnd-kit/core';
import {SortableContext,useSortable,rectSortingStrategy,sortableKeyboardCoordinates} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {Pin,Archive,ArchiveRestore,GripVertical,Palette,Plus,Search,ExternalLink,X,Check,ImagePlus,Copy,SquareCheck,Type,Bold,Italic,Underline,Undo2,Redo2,MoreVertical,CalendarDays,Code,Brush,HelpCircle,ArrowLeft,ListChecks,Tags,Bell,LayoutGrid,Rows3,Mic,Lock,LockOpen} from 'lucide-react';
import {isPinned,pinnedNotes,pinPresentation,pinBranch,pinTitle,patchPin,setPinned,reorderPin,editPinDraft,formatPinDraft,PINBOARD_COLORS,cardLabels,cardTagKeys,cardBoard,pinBoards,setBoard,dateChip,foldChecked,moveToEdge,bulkPins,cardPosition,duplicatePin,setChecklist,hasChecklist,uncheckAll,checkedItems,cardReminder,setPinReminder,clearPinReminder,reminderChoices,cardTypes} from './pinboard.mjs';
import {RichRead} from './editor';
import {pinLock,isMaskedPin,createPinLock,verifyPinLock,setPinLock,removePinLock,checkNewPinPassword,maskedCount,PIN_PASSWORD_MIN,PIN_UNLOCK_TRIES,PIN_UNLOCK_WAIT_MS} from './pin-mask.mjs';
import {marks,encode} from './domain.mjs';
import {readTable} from './table.mjs';
import {EmojiText} from './AnimatedEmoji';
import type {Editor} from '@tiptap/core';
import {useEditorToolbarState} from './editor-toolbar-state';
import {usePalettePosition} from './usePalettePosition';
import {tagsInText,bulletTagStyle,editText} from './tags.mjs';
import {notePath} from './relations.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {useImageUrl} from './ImageTools';
import {useInfiniteLimit} from './useInfiniteLimit';
import {useBackClose} from './back-stack';
import {useRememberedState,useRememberedScroll} from './ViewMemory';
import {accountLocalKey,type Node,type Workspace} from './data';
import './pinboard.css';

export type PinDraft={id:string;title:string;body:string;checklist:boolean;bodyFormatting?:string;pinned?:boolean;color?:string};
type Draft=PinDraft;
export type PinOwner={methods:('google'|'password')[];email:string;confirm:(method:'google'|'password',password?:string)=>Promise<void>};
type Props={owner?:PinOwner;onDelete?:(ids:string[])=>void;onVoice?:()=>void;canUndo?:boolean;canRedo?:boolean;onUndo?:(redo?:boolean)=>void;onImages?:(id:string,files:File[])=>void;onDrawing?:(id:string)=>void;onSchedule?:(id:string)=>void;onFocusBody?:(id:string)=>void;renderFormat?:()=>ReactNode;saveError?:string;doc:Workspace;assets:Map<string,Blob>;disabled:boolean;onChange:(update:(doc:Workspace)=>Workspace)=>void;onOpen:(id:string)=>void;onEditEnd:()=>void;renderEditor:(id:string)=>ReactNode;onCreate:(draft:Draft,files:File[])=>Promise<string>;onToggle:(id:string)=>void};
const emptyDraft=():Draft=>({id:crypto.randomUUID(),title:'',body:'',checklist:false,pinned:true});
function PinDialog({title,children,onClose,color}:{title:string;children:ReactNode;onClose:()=>void;color?:string}){
 const ref=useRef<HTMLDialogElement>(null),latest=useRef(onClose);latest.current=onClose;
 useBackClose(true,()=>latest.current());
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null,el=ref.current!;if(el.showModal)el.showModal();else el.setAttribute('open','');[...el.querySelectorAll<HTMLButtonElement>('[aria-label="Close note"],[aria-label="Back to Pinboard"]')].find(b=>b.offsetParent)?.focus({preventScroll:true});return()=>{if(el.open&&el.close)el.close();if(previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 return <dialog ref={ref} className="pin-dialog" data-bullet-color={color||undefined} aria-label={title} onCancel={e=>{e.preventDefault();e.stopPropagation();latest.current();}} onClick={e=>{if(e.target!==e.currentTarget)return;const box=e.currentTarget.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)latest.current();}}>{children}</dialog>;
}
export function PinboardFormatTools({editor,disabled=false}:{editor:Editor|null;disabled?:boolean}){
 useEditorToolbarState(editor);
 return <div className="pin-format-tools" role="toolbar" aria-label="Note formatting" onMouseDown={e=>e.preventDefault()}>{[['bold','Bold',Bold],['italic','Italic',Italic],['underline','Underline',Underline],['code','Inline code',Code]].map(([mark,label,Glyph]:any)=><button key={mark} type="button" aria-label={label} title={label} aria-pressed={!!editor?.isActive(mark)} disabled={disabled||!editor||editor.isDestroyed} onClick={()=>editor?.chain().focus().toggleMark(mark).run()}><Glyph size={18}/></button>)}</div>;
}
// Card previews stay bounded and passive. Full tables, code and masked content remain in the editor.
function PinPreview({node,links=false}:{node:Node;links?:boolean}){
 const text=node.text.slice(0,600),ranges=marks(node.formatting,node.text.length).filter((m:any)=>m.start<text.length).map((m:any)=>({...m,end:Math.min(m.end,text.length)}));
 let safe=text;for(const m of ranges.filter((m:any)=>m.style==='MASK'))safe=safe.slice(0,m.start)+'•'.repeat(m.end-m.start)+safe.slice(m.end);
 if(node.codeLanguage)return <code>{safe}</code>;if(readTable(text))return <EmojiText text={safe}/>;
 if(links){const matches=[...safe.matchAll(/https?:\/\/[^\s<>]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)];if(matches.length){let at=0;return <>{matches.map(m=>{const start=at;at=m.index!+m[0].length;return <span key={m.index}><PinPreview node={{...node,text:safe.slice(start,m.index),formatting:encode(ranges.filter((r:any)=>r.end>start&&r.start<m.index!).map((r:any)=>({...r,start:Math.max(r.start,start)-start,end:Math.min(r.end,m.index!)-start})))}}/><a href={m[0].includes('://')?m[0]:'mailto:'+m[0]} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>{m[0]}</a></span>;})}<PinPreview node={{...node,text:safe.slice(at),formatting:encode(ranges.filter((r:any)=>r.end>at).map((r:any)=>({...r,start:Math.max(r.start,at)-at,end:r.end-at})))}}/></>;}}
 return <RichRead node={{...node,text:safe,formatting:encode(ranges.filter((m:any)=>m.style!=='MASK')),codeLanguage:'',blockStyle:undefined}} literal connected={false}/>;
}
function ColourPicker({value,onChange,disabled}:{value:string;onChange:(color:string)=>void;disabled:boolean}){
 const details=useRef<HTMLDetailsElement>(null),panel=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false);usePalettePosition(open,details,panel);
 return <details ref={details} className={'pin-colours format-palette'+(disabled?' is-disabled':'')} onToggle={e=>setOpen(e.currentTarget.open&&!disabled)}><summary aria-label="Card colour" title="Card colour" aria-disabled={disabled||undefined} tabIndex={disabled?-1:undefined} onClick={e=>{if(disabled)e.preventDefault();}}><Palette size={17}/></summary><div ref={panel} className="palette-popover" role="group" aria-label="Card colours">{['',...PINBOARD_COLORS].map(color=><button type="button" key={color} disabled={disabled} data-bullet-color={color||undefined} className="pin-colour" aria-label={color?color[0].toUpperCase()+color.slice(1)+' card':'Default card'} aria-pressed={value===color} onClick={()=>{onChange(color);if(details.current)details.current.open=false;}}>{value===color&&<Check size={14}/>}</button>)}</div></details>;
}
function NoteMore({children}:{children:ReactNode}){
 const details=useRef<HTMLDetailsElement>(null),panel=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false);usePalettePosition(open,details,panel);
 return <details ref={details} className="pin-more-menu format-palette" onToggle={e=>setOpen(e.currentTarget.open)}><summary aria-label="More note options" title="More"><MoreVertical size={19}/></summary><div ref={panel} className="palette-popover" onClick={e=>{if((e.target as HTMLElement).closest('button')&&details.current)details.current.open=false;}}>{children}</div></details>;
}
type LockMode='set'|'unlock'|'change'|'forgot';
export type LockRequest={mode:LockMode;reason?:string;done:()=>void};
// Wrong tries are counted per page load so reopening the dialog does not reset the wait.
const unlockTries={count:0,until:0};
function PinLockDialog({request,lock,doc,owner,onClose,onSaveLock,onForget}:{request:LockRequest;lock:string|null;doc:Workspace;owner?:PinOwner;onClose:()=>void;onSaveLock:(lock:string)=>void;onForget:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),latest=useRef(onClose);latest.current=onClose;
 const [mode,setMode]=useState<LockMode>(request.mode),[current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[now,setNow]=useState(Date.now()),[account,setAccount]=useState('');
 useBackClose(true,()=>latest.current());
 useEffect(()=>{const el=ref.current!;if(el.showModal)el.showModal();else el.setAttribute('open','');return()=>{if(el.open&&el.close)el.close();};},[]);
 useEffect(()=>{requestAnimationFrame(()=>ref.current?.querySelector<HTMLInputElement>('input')?.focus());},[mode]);
 const wait=Math.max(0,Math.ceil((unlockTries.until-now)/1000));
 useEffect(()=>{if(!wait)return;const t=setTimeout(()=>setNow(Date.now()),1000);return()=>clearTimeout(t);},[wait,now]);
 const checkCurrent=async(value:string)=>{
  if(unlockTries.until>Date.now()){setNow(Date.now());return false;}
  if(await verifyPinLock(lock,value)){unlockTries.count=0;return true;}
  unlockTries.count++;if(unlockTries.count>=PIN_UNLOCK_TRIES){unlockTries.count=0;unlockTries.until=Date.now()+PIN_UNLOCK_WAIT_MS;setNow(Date.now());}
  setError('That password is not right.');return false;
 };
 const submit=async()=>{
  if(busy)return;setError('');setBusy(true);
  try{
   if(mode==='unlock'){if(await checkCurrent(current))request.done();return;}
   if(mode==='change'&&!(await checkCurrent(current)))return;
   const problem=checkNewPinPassword(password,confirm);if(problem){setError(problem);return;}
   onSaveLock(await createPinLock(password));request.done();
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 // Resetting proves the account owner is present by signing in to the RemoNook account again.
 const reset=async(method:'google'|'password')=>{if(busy||!owner)return;setError('');setBusy(true);try{await owner.confirm(method,account);onForget();latest.current();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const methods=owner?.methods||[];
 const title=mode==='set'?'Set a Pinboard password':mode==='change'?'Change Pinboard password':mode==='forgot'?'Forgot the password?':'Enter Pinboard password';
 const count=maskedCount(doc);
 return <dialog ref={ref} className="pin-lock-dialog" aria-label={title} onCancel={e=>{e.preventDefault();e.stopPropagation();latest.current();}}>
  <form onSubmit={e=>{e.preventDefault();void submit();}}>
   <h2><Lock size={18}/>{title}</h2>
   {mode==='forgot'?<>
    {methods.length?<>
     <p>The password cannot be recovered. To remove it, sign in to your RemoNook account again{owner?.email?<> ({owner.email})</>:null}. This shows {count===1?'your 1 masked note':`all ${count} masked notes`} again. Nothing in the notes is deleted.</p>
     {methods.includes('password')&&<label>Account password<input type="password" autoComplete="current-password" aria-label="RemoNook account password" value={account} disabled={busy} onChange={e=>setAccount(e.target.value)}/></label>}
    </>:<p>The password cannot be recovered. Removing it needs you to sign in to your RemoNook account again, and this device is not signed in. Sign in from Settings, then try again. Your notes are safe.</p>}
    {error&&<p role="alert" className="pin-error">{error}</p>}
    <div className="pin-lock-actions"><button type="button" disabled={busy} onClick={()=>{setError('');setMode(request.mode);}}>Back</button>
     {methods.includes('password')&&<button type="button" className="pin-lock-submit" disabled={busy||!account} onClick={()=>void reset('password')}>{busy?'Checking…':'Confirm and remove password'}</button>}
     {methods.includes('google')&&<button type="button" className={methods.includes('password')?'':'pin-lock-submit'} disabled={busy} onClick={()=>void reset('google')}>{busy&&!methods.includes('password')?'Checking…':'Sign in with Google to remove'}</button>}
    </div>
   </>:<>
    {mode==='set'&&<p>{request.reason||'Masked notes stay hidden on this Pinboard until this password is entered.'} This password works on all your devices. It hides notes on screen; it does not encrypt them.</p>}
    {mode==='unlock'&&request.reason&&<p>{request.reason}</p>}
    {(mode==='unlock'||mode==='change')&&<label>{mode==='change'?'Current password':'Password'}<input type="password" autoComplete="current-password" aria-label={mode==='change'?'Current password':'Pinboard password'} value={current} disabled={busy||!!wait} onChange={e=>setCurrent(e.target.value)}/></label>}
    {(mode==='set'||mode==='change')&&<><label>{mode==='change'?'New password':'Password'}<input type="password" autoComplete="new-password" minLength={PIN_PASSWORD_MIN} aria-label={mode==='change'?'New password':'New Pinboard password'} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label>
     <label>Type it again<input type="password" autoComplete="new-password" aria-label="Confirm Pinboard password" value={confirm} disabled={busy} onChange={e=>setConfirm(e.target.value)}/></label></>}
    {wait>0&&<p role="status" className="pin-lock-wait">Too many tries. Try again in {wait} s.</p>}
    {error&&!wait&&<p role="alert" className="pin-error">{error}</p>}
    <div className="pin-lock-actions">
     {(mode==='unlock'||mode==='change')&&<button type="button" className="pin-lock-forgot" onClick={()=>{setError('');setMode('forgot');}}>Forgot password?</button>}
     <button type="button" onClick={()=>latest.current()}>Cancel</button>
     <button type="submit" className="pin-lock-submit" disabled={busy||!!wait}>{busy?'Checking…':mode==='unlock'?'Unlock':'Save password'}</button>
    </div>
   </>}
  </form>
 </dialog>;
}
type CardActions={notify:(message:string,undo?:boolean)=>void;onDelete?:(ids:string[])=>void;onSchedule?:(id:string)=>void;boards:{key:string;label:string}[];selecting:boolean;selected:boolean;onSelect:(id:string)=>void;onStartSelect:(id:string)=>void;masked:boolean;hidden:boolean;onMask:(id:string)=>void;onUnmask:(id:string)=>void;onUnlock:(id:string,open:boolean)=>void;onRelock:(id:string)=>void;onChangePassword:()=>void};
function CardMenu({children,label}:{children:ReactNode;label:string}){
 const details=useRef<HTMLDetailsElement>(null),panel=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false);usePalettePosition(open,details,panel);
 return <details ref={details} className="pin-move format-palette" onToggle={e=>setOpen(e.currentTarget.open)}><summary aria-label={label} title={label}><MoreVertical size={18}/></summary><div ref={panel} className="palette-popover" onClick={e=>{if((e.target as HTMLElement).closest('button:not([data-keep-open])')&&details.current)details.current.open=false;}}>{children}</div></details>;
}
function Card({node,doc,assets,disabled,onChange,onOpen,onToggle,index,total,filtered,onMove,actions}:{node:Node;doc:Workspace;assets:Map<string,Blob>;disabled:boolean;onChange:Props['onChange'];onOpen:()=>void;onToggle:Props['onToggle'];index:number;total:number;filtered:boolean;onMove:(direction:number|'top'|'bottom')=>void;actions:CardActions}){
 const sortable=useSortable({id:node.id,disabled:disabled||filtered||actions.selecting}),body=useRef<HTMLDivElement>(null),[span,setSpan]=useState(()=>40+Math.min(8,pinBranch(doc,node.id).length)*10),[showChecked,setShowChecked]=useState(false);
 const rows=useMemo<{node:Node;depth:number}[]>(()=>pinBranch(doc,node.id),[doc.tables.bullets,node.id]);
 const folded=useMemo(()=>foldChecked(rows.filter(row=>row.depth<3)),[rows]);
 const visible=(showChecked?[...folded.open,...folded.checked]:folded.open),preview=visible.slice(0,24),hidden=rows.filter(row=>row.depth<3).length-folded.checked.length-preview.length+(showChecked?folded.checked.length:0);
 const presentation=pinPresentation(doc,node.id),title=pinTitle(node),displayTitle=editText(node,tagsInText(node.text).map(t=>({start:t.start,end:t.end,text:''})),marks,encode),idx=useMemo(()=>snapshotIndex(doc.tables.bullets),[doc.tables.bullets]);
 const media=useMemo(()=>{const ids=new Set([node.id,...rows.map(row=>row.node.mirrorSourceId||row.node.id)]);return doc.tables.media.filter(item=>ids.has(item.bulletId)&&String(item.mimeType).startsWith('image/'));},[doc.tables.media,node.id,rows]);
 const image=media[0],blob=image?assets.get('media/'+image.fileName):undefined,url=useImageUrl(image||{},blob);
 const labels=cardLabels(node,rows),chip=dateChip(node),board=cardBoard(node),name=title.text.trim()||'Untitled note',reminder=cardReminder(doc,node.id),list=hasChecklist(doc,node.id),checked=checkedItems(doc,node.id);
 // Swipe sideways on a touch screen to archive (or restore), as in Keep. Vertical scrolling is unaffected.
 const swipe=useRef<{x:number;y:number;id:number;dx:number}|null>(null),[dx,setDx]=useState(0);
 const swipeStart=(e:React.PointerEvent)=>{if(e.pointerType!=='touch'||actions.selecting||disabled||(e.target as HTMLElement).closest('button,input,a,label,summary'))return;swipe.current={x:e.clientX,y:e.clientY,id:e.pointerId,dx:0};};
 const swipeMove=(e:React.PointerEvent)=>{const s=swipe.current;if(!s||s.id!==e.pointerId)return;const x=e.clientX-s.x,y=e.clientY-s.y;if(Math.abs(y)>Math.abs(x)&&Math.abs(y)>12){swipe.current=null;setDx(0);return;}if(Math.abs(x)>12){s.dx=x;setDx(x);}};
 const swipeEnd=()=>{const s=swipe.current;swipe.current=null;setDx(0);if(s&&Math.abs(s.dx)>96)change(d=>patchPin(d,node.id,{archived:!presentation.archived}),presentation.archived?'Card restored':'Card archived');};
 const remind=(r:{date:string;time:string;label:string})=>change(d=>setPinReminder(d,node.id,r),`Reminder set: ${r.label.toLowerCase()} at ${r.time}`);
 useLayoutEffect(()=>{const el=body.current;if(!el)return;let frame=0;const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setSpan(Math.max(1,Math.ceil((el.getBoundingClientRect().height+20)/4))));};update();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);observer?.observe(el);return()=>{observer?.disconnect();cancelAnimationFrame(frame);};},[]);
 const change=(update:(d:Workspace)=>Workspace,message?:string)=>{if(disabled)return;onChange(update);if(message)actions.notify(message,true);};
 const open=()=>{if(actions.selecting)actions.onSelect(node.id);else if(actions.hidden)actions.onUnlock(node.id,true);else onOpen();};
 const archive=()=>change(d=>patchPin(d,node.id,{archived:!presentation.archived}),presentation.archived?'Card restored':'Card archived');
 const newBoard=()=>{const value=window.prompt('Board name (for example Work or Home)');if(value&&value.trim())change(d=>setBoard(d,node.id,value),'Moved to '+value.trim());};
 return <article ref={sortable.setNodeRef} className={'pin-card-wrap'+(sortable.isDragging?' is-dragging':'')+(actions.selected?' is-selected':'')} data-pin-id={node.id} style={{gridRowEnd:'span '+span,transform:CSS.Transform.toString(sortable.transform),transition:sortable.transition,zIndex:sortable.isDragging?4:undefined}}>
 <div ref={body} className={"pin-card "+(bulletTagStyle(node.text)?.classes||'')+(dx?' is-swiping':'')} data-bullet-color={presentation.color||undefined} style={dx?{transform:`translateX(${dx}px)`,opacity:Math.max(.35,1-Math.abs(dx)/260)}:undefined} onPointerDown={swipeStart} onPointerMove={swipeMove} onPointerUp={swipeEnd} onPointerCancel={()=>{swipe.current=null;setDx(0);}}>
  {actions.selecting?<label className="pin-select"><input type="checkbox" checked={actions.selected} aria-label={'Select '+(actions.hidden?'masked note':name)} onChange={()=>actions.onSelect(node.id)}/></label>
   :<button type="button" className="pin-card-pin" aria-label="Unpin note" title="Unpin from Pinboard" disabled={disabled} onClick={()=>change(d=>setPinned(d,node.id,false),'Unpinned. The note stays in your notes.')}><Pin size={18}/></button>}
  {actions.hidden?<div className="pin-card-content pin-masked" onClick={e=>{if(!(e.target as HTMLElement).closest('button,input,label,a'))open();}}><button className="pin-heading pin-masked-heading" type="button" onClick={open} aria-label={actions.selecting?'Select masked note':'Unlock masked note'}><Lock size={22}/><span>Masked note</span><small>Enter the password to see it</small></button></div>:<>
  {url&&<button type="button" className="pin-cover" onClick={open} aria-label={'Open images in '+name}><img src={url} alt={image.credit||'Note image'} loading="lazy"/>{media.length>1&&<span>+{media.length-1}</span>}</button>}
  <div className="pin-card-content" onClick={e=>{if(!(e.target as HTMLElement).closest('button,input,label,a'))open();}}><button className="pin-heading" type="button" onClick={open} aria-label={(actions.selecting?'Select ':'Edit ')+name}><PinPreview node={{...node,...displayTitle}}/>{!title.text.trim()&&<span>Untitled note</span>}</button>
   <div className="pin-preview">{preview.map(({node:child,depth})=><div className={"pin-preview-row "+(bulletTagStyle(child.text)?.classes||'')} key={child.id} style={{paddingInlineStart:depth*14}}>
    {(child.taskState==='TODO'||child.taskState==='DONE'||bulletTagStyle(child.text)?.checkbox)?<label className="pin-check"><input type="checkbox" disabled={disabled||actions.selecting} aria-label={'Complete '+child.text} checked={child.taskState==='DONE'||!!bulletTagStyle(child.text)?.checkbox?.done} onChange={()=>onToggle(child.id)}/></label>:<span className="pin-preview-marker" aria-hidden="true">{child.listType==='ORDERED'?(idx.children.get(child.parentId)||[]).filter((n:Node)=>n.listType==='ORDERED').findIndex((n:Node)=>n.id===child.id)+1+'.':child.listType==='NONE'?'':'•'}</span>}
    <div className={'pin-preview-text '+(child.taskState==='DONE'?'is-done':'')}><PinPreview node={child} links/>{!child.text&&<span className="pin-muted">Empty bullet</span>}</div>
   </div>)}</div>
   {hidden>0&&<button type="button" className="pin-more" onClick={open}>+{hidden} more {hidden===1?'bullet':'bullets'}</button>}
   {folded.count>0&&<button type="button" className="pin-more pin-checked-toggle" aria-expanded={showChecked} onClick={()=>setShowChecked(!showChecked)}>{showChecked?'Hide':'Show'} {folded.count} checked {folded.count===1?'item':'items'}</button>}
   {(!!labels.length||chip||board||reminder)&&<div className="pin-labels">
    {reminder&&<button type="button" className="pin-date pin-reminder" disabled={disabled} title={'Reminder '+reminder.date+(reminder.time?' '+reminder.time:'')} aria-label={'Reminder '+(dateChip({dueDate:reminder.date} as any)?.label||reminder.date)+(reminder.time?' at '+reminder.time:'')+'. Remove reminder'} onClick={()=>change(d=>clearPinReminder(d,node.id),'Reminder removed')}><Bell size={12}/>{dateChip({dueDate:reminder.date} as any)?.label}{reminder.time?' '+reminder.time:''}<X size={11}/></button>}
    {chip&&<button type="button" className={'pin-date is-'+chip.state} disabled={!actions.onSchedule||disabled} title={'Scheduled '+chip.date} aria-label={'Scheduled '+chip.label+(chip.state==='overdue'?', overdue':'')+'. Change date'} onClick={()=>actions.onSchedule?.(node.id)}><CalendarDays size={12}/>{chip.label}</button>}
    {board&&<span className="pin-board-chip">{actions.boards.find(b=>b.key===board)?.label||board}</span>}
    {labels.map(tag=><span key={tag.start}>{tag.raw}</span>)}
   </div>}
  </div></>}
  <footer>{actions.hidden?<span className="pin-source"/>:<span className="pin-source" title={notePath(doc.tables.bullets,node.parentId,idx)}><EmojiText text={idx.byId.get(node.parentId)?.text||'Notes'}/></span>}{!actions.selecting&&<div className="pin-card-actions">
   {actions.masked&&!actions.hidden&&<button type="button" className="pin-relock" aria-label="Lock note again" title="Lock again" onClick={()=>actions.onRelock(node.id)}><LockOpen size={17}/></button>}
   <span className="pin-wide-only"><ColourPicker disabled={disabled} value={presentation.color} onChange={color=>change(d=>patchPin(d,node.id,{color}),color?'Colour changed':'Colour removed')}/></span>
   <button type="button" className="pin-wide-only" aria-label={presentation.archived?'Restore card':'Archive card'} title={presentation.archived?'Restore card':'Archive card'} disabled={disabled} onClick={archive}>{presentation.archived?<ArchiveRestore size={17}/>:<Archive size={17}/>}</button>
   <CardMenu label="Card options">{actions.hidden?<>
    <button type="button" onClick={()=>actions.onUnlock(node.id,true)}>Unlock and open</button>
    <button type="button" onClick={()=>actions.onUnlock(node.id,false)}>Unlock on board</button>
    <button type="button" disabled={disabled} onClick={archive}>{presentation.archived?'Restore card':'Archive'}</button>
   </>:<>
    <button type="button" onClick={onOpen}>Edit note</button>
    <p className="pin-menu-heading">Remind me</p>
    {reminderChoices().map(r=><button key={r.label} type="button" disabled={disabled} onClick={()=>remind(r)}>{r.label} <small>{r.time}</small></button>)}
    {actions.onSchedule&&<button type="button" disabled={disabled} onClick={()=>actions.onSchedule?.(node.id)}>Pick a date…</button>}
    {reminder&&<button type="button" disabled={disabled} onClick={()=>change(d=>clearPinReminder(d,node.id),'Reminder removed')}>Remove reminder</button>}
    <p className="pin-menu-heading">Card</p>
    <div className="pin-menu-colours" role="group" aria-label="Card colour">{['',...PINBOARD_COLORS].map(color=><button type="button" key={color} disabled={disabled} data-bullet-color={color||undefined} className="pin-colour" aria-label={color?color[0].toUpperCase()+color.slice(1)+' card':'Default card'} aria-pressed={presentation.color===color} onClick={()=>change(d=>patchPin(d,node.id,{color}),color?'Colour changed':'Colour removed')}>{presentation.color===color&&<Check size={12}/>}</button>)}</div>
    <button type="button" disabled={disabled} onClick={archive}>{presentation.archived?'Restore card':'Archive'}</button>
    <button type="button" disabled={disabled} onClick={()=>{let made='';change(d=>{const r=duplicatePin(d,node.id);made=r.id;return r.doc;},'Copy made');}}>Make a copy</button>
    <button type="button" disabled={disabled} onClick={()=>change(d=>setChecklist(d,node.id,!list),list?'Checkboxes hidden':'Checkboxes shown')}>{list?'Hide checkboxes':'Show checkboxes'}</button>
    {list&&checked.length>0&&<button type="button" disabled={disabled} onClick={()=>change(d=>uncheckAll(d,node.id),'Unchecked all items')}>Uncheck all items</button>}
    {list&&checked.length>0&&actions.onDelete&&<button type="button" disabled={disabled} onClick={()=>actions.onDelete?.(checked)}>Delete checked items</button>}
    {!presentation.archived&&<>
     <button type="button" disabled={disabled||filtered||index===0} onClick={()=>onMove('top')}>Move to top</button>
     <button type="button" disabled={disabled||filtered||index===0} onClick={()=>onMove(-1)}>Move earlier</button>
     <button type="button" disabled={disabled||filtered||index===total-1} onClick={()=>onMove(1)}>Move later</button>
     <button type="button" disabled={disabled||filtered||index===total-1} onClick={()=>onMove('bottom')}>Move to bottom</button>
     <p className="pin-menu-heading">Board</p>
     {board&&<button type="button" disabled={disabled} onClick={()=>change(d=>setBoard(d,node.id,''),'Moved to the main board')}>Main board</button>}
     {actions.boards.filter(b=>b.key!==board).map(b=><button key={b.key} type="button" disabled={disabled} onClick={()=>change(d=>setBoard(d,node.id,b.label),'Moved to '+b.label)}>{b.label}</button>)}
     <button type="button" disabled={disabled} onClick={newBoard}>New board…</button>
     <p className="pin-menu-heading"> </p>
     <button type="button" onClick={()=>actions.onStartSelect(node.id)}>Select cards</button>
    </>}
    <button type="button" disabled={disabled} onClick={()=>change(d=>setPinned(d,node.id,false),'Unpinned. The note stays in your notes.')}>Unpin</button>
    <p className="pin-menu-heading">Privacy</p>
    {actions.masked?<>
     <button type="button" onClick={()=>actions.onRelock(node.id)}>Lock again</button>
     <button type="button" disabled={disabled} onClick={()=>actions.onUnmask(node.id)}>Remove mask</button>
     <button type="button" disabled={disabled} onClick={actions.onChangePassword}>Change password…</button>
    </>:<button type="button" disabled={disabled} onClick={()=>actions.onMask(node.id)}>Mask with password</button>}
    {actions.onDelete&&<button type="button" className="pin-menu-danger" disabled={disabled} onClick={()=>actions.onDelete?.([node.id])}>Delete note</button>}
   </>}</CardMenu>
   {!presentation.archived&&<button type="button" className="pin-drag pin-wide-only" ref={sortable.setActivatorNodeRef} {...sortable.attributes} {...sortable.listeners} disabled={disabled||filtered} aria-label={'Reorder '+(actions.hidden?'masked note':title.text.trim())} title="Space to pick up, arrows to move, Space to drop"><GripVertical size={16}/></button>}
  </div>}</footer>
 </div></article>;
}
function DraftImages({files,onRemove}:{files:File[];onRemove:(index:number)=>void}){
 const [urls,setUrls]=useState<string[]>([]);useEffect(()=>{const next=files.map(file=>URL.createObjectURL(file));setUrls(next);return()=>next.forEach(url=>URL.revokeObjectURL(url));},[files]);
 return files.length?<div className="pin-draft-images">{files.map((file,i)=><figure key={i}>{urls[i]&&<img src={urls[i]} alt={file.name}/>}<button type="button" aria-label={'Remove '+file.name} onClick={()=>onRemove(i)}><X size={16}/></button></figure>)}</div>:null;
}
function NoteComposer({draft,setDraft,files,setFiles,busy,disabled,error,onSave,onKeep,onDrawing}:{draft:Draft;setDraft:(d:Draft)=>void;files:File[];setFiles:(files:File[])=>void;busy:boolean;disabled:boolean;error:string;onSave:()=>void;onKeep:()=>void;onDrawing?:()=>void}){
 const body=useRef<HTMLTextAreaElement>(null),history=useRef<{undo:Draft[];redo:Draft[]}>({undo:[],redo:[]}),[tick,refresh]=useState(0),[format,setFormat]=useState(false),selection=useRef({start:0,end:0}),list=useRef<HTMLDivElement>(null),[listText,setListText]=useState(false);
 const update=(next:Draft)=>{history.current.undo.push(draft);if(history.current.undo.length>50)history.current.undo.shift();history.current.redo=[];setDraft(next);refresh(t=>t+1);};
 const undo=(redo=false)=>{const from=redo?history.current.redo:history.current.undo,to=redo?history.current.undo:history.current.redo,next=from.pop();if(next){to.push(draft);setDraft(next);refresh(t=>t+1);}};
 useEffect(()=>{(body.current||list.current?.querySelector<HTMLInputElement>('input[type=text]'))?.focus({preventScroll:true});},[]);
 useLayoutEffect(()=>{const el=body.current;if(el){el.style.height='auto';el.style.height=Math.min(420,Math.max(64,el.scrollHeight))+'px';}},[draft.body]);
 return <form className="pin-new-form" aria-label="New note" onKeyDown={e=>{if(e.key==='Escape'&&!(e.target as HTMLElement).closest('details[open]')){e.preventDefault();e.stopPropagation();onSave();}}} data-bullet-color={draft.color||undefined} onSubmit={e=>{e.preventDefault();onSave();}}>
  <button type="button" className="pin-compose-pin" aria-label={draft.pinned===false?'Pin new note':'Unpin new note'} aria-pressed={draft.pinned!==false} title={draft.pinned===false?'Pin to board':'Pinned to board'} disabled={busy} onClick={()=>update({...draft,pinned:draft.pinned===false,...(draft.pinned!==false?{title:pinTitle({text:draft.title,formatting:''}).text}:{} )})}><Pin size={21} fill={draft.pinned!==false?'currentColor':'none'}/></button>
  <input aria-label="Note title" placeholder="Title" value={draft.title} disabled={busy} onChange={e=>update({...draft,title:e.target.value,pinned:isPinned({text:e.target.value})?true:draft.pinned})}/>
  <DraftImages files={files} onRemove={i=>setFiles(files.filter((_,at)=>at!==i))}/>
  {draft.checklist&&!listText?<div ref={list} className="pin-draft-checklist" role="group" aria-label="Checklist items">{draft.body.split('\n').map((raw,index)=>{
   const done=/^\s*-?\s*\[[xX]\]/.test(raw),text=raw.replace(/^\s*-?\s*\[[ xX]\]\s*/,'');
   const replace=(value:string)=>{const rows=draft.body.split('\n');rows[index]=value;update(editPinDraft(draft,rows.join('\n')));};
   const focusItem=(at:number)=>requestAnimationFrame(()=>list.current?.querySelector<HTMLInputElement>(`[aria-label="Checklist item ${at+1}"]`)?.focus());
      const remove=()=>{const rows=draft.body.split('\n');rows.splice(index,1);update(editPinDraft(draft,rows.join('\n')));focusItem(Math.max(0,index-1));};
   return <div key={index} className={done?'is-done':''}><input type="checkbox" aria-label={'Complete draft item '+(index+1)} checked={done} disabled={busy} onChange={()=>replace((done?'':'[x] ')+text)}/><input type="text" aria-label={'Checklist item '+(index+1)} placeholder="List item" value={text} disabled={busy} onChange={e=>replace((done?'[x] ':'')+e.target.value)} onPaste={e=>{const value=e.clipboardData.getData('text/plain');if(value.includes('\n')){e.preventDefault();replace((done?'[x] ':'')+text.slice(0,e.currentTarget.selectionStart||0)+value+text.slice(e.currentTarget.selectionEnd||0));}}} onSelect={e=>{const base=draft.body.split('\n').slice(0,index).reduce((sum,row)=>sum+row.length+1,0)+raw.length-text.length;selection.current={start:base+(e.currentTarget.selectionStart||0),end:base+(e.currentTarget.selectionEnd||0)};}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();const rows=draft.body.split('\n');rows[index]=(done?'[x] ':'')+text.slice(0,e.currentTarget.selectionStart||0);rows.splice(index+1,0,text.slice(e.currentTarget.selectionEnd||0));update(editPinDraft(draft,rows.join('\n')));focusItem(index+1);}else if(e.key==='Backspace'&&!text&&draft.body.includes('\n')){e.preventDefault();remove();}}}/><button type="button" aria-label={'Remove draft item '+(index+1)} disabled={busy} onClick={remove}><X size={15}/></button></div>;
  })}<button type="button" className="pin-add-list-item" disabled={busy} onClick={()=>{const rows=draft.body.split('\n');update(editPinDraft(draft,draft.body+'\n'));requestAnimationFrame(()=>list.current?.querySelector<HTMLInputElement>(`[aria-label="Checklist item ${rows.length+1}"]`)?.focus());}}><Plus size={16}/>List item</button></div>:<textarea ref={body} aria-label="Note text" placeholder={draft.checklist?'One item per line…':'Take a note…'} value={draft.body} disabled={busy} onSelect={e=>{selection.current={start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd};}} onChange={e=>update(editPinDraft(draft,e.target.value))}/>}

  {format&&<div className="pin-format-tools" role="toolbar" aria-label="Draft formatting" onMouseDown={e=>e.preventDefault()}>{[['BOLD','Bold',Bold],['ITALIC','Italic',Italic],['UNDERLINE','Underline',Underline],['CODE','Inline code',Code]].map(([style,label,Glyph]:any)=><button type="button" key={style} aria-label={label} disabled={busy||!draft.body} onClick={()=>{update(formatPinDraft(draft,selection.current.start,selection.current.end,style));body.current?.focus();}}><Glyph size={17}/></button>)}</div>}
  {draft.bodyFormatting&&<div className="pin-draft-format-preview" aria-label="Formatted text preview"><PinPreview node={{text:draft.body,formatting:draft.bodyFormatting} as Node}/></div>}
  {!!files.length&&<p className="pin-file-hint">Images are ready to add. Save before leaving this page.</p>}
  {error&&<p role="alert" className="pin-error">{error}</p>}
  <footer className="pin-note-toolbar"><div className="pin-toolbar-actions">
   <button type="button" aria-label="Format note text" title="Format text" aria-expanded={format} disabled={busy} onClick={()=>setFormat(!format)}><Type size={19}/></button>
   <ColourPicker disabled={busy} value={draft.color||''} onChange={color=>update({...draft,color})}/>
   <button type="button" aria-label="Checklist" aria-pressed={draft.checklist} title="Checklist" disabled={busy} onClick={()=>update({...draft,checklist:!draft.checklist})}><SquareCheck size={19}/></button>
   {onDrawing&&<button type="button" aria-label="Add drawing" title="Drawing" disabled={busy||disabled} onClick={onDrawing}><Brush size={19}/></button>}
   <label className="pin-image-action" title="Add images"><ImagePlus size={19}/><input type="file" aria-label="Add images" accept="image/*" multiple disabled={busy} onChange={e=>{setFiles([...files,...Array.from(e.target.files||[])]);e.target.value='';}}/></label>
   <NoteMore><button type="button" disabled={busy} onClick={onKeep}>Keep draft</button>{draft.checklist&&<button type="button" onClick={e=>{setListText(!listText);e.currentTarget.closest('details')?.removeAttribute('open');}}>{listText?'Show checklist':'Edit checklist as text'}</button>}</NoteMore>
   <button type="button" aria-label="Undo draft" title="Undo" disabled={busy||!history.current.undo.length} onClick={()=>undo()}><Undo2 size={19}/></button>
   <button type="button" aria-label="Redo draft" title="Redo" disabled={busy||!history.current.redo.length} onClick={()=>undo(true)}><Redo2 size={19}/></button>
  </div><button type="submit" className="pin-close-action" aria-label="Close new note" disabled={busy||disabled}>{busy?'Saving…':'Close'}</button></footer>
 </form>;
}
const TYPES:[string,string][]=[['list','Checklists'],['images','Images'],['links','Links'],['reminders','Dates and reminders']];
function TagFilter({labels,value,onChange}:{labels:string[];value:string[];onChange:(v:string[])=>void}){
 const details=useRef<HTMLDetailsElement>(null),panel=useRef<HTMLDivElement>(null),[open,setOpen]=useState(false);usePalettePosition(open,details,panel);
 const toggle=(key:string)=>onChange(value.includes(key)?value.filter(v=>v!==key):[...value,key]);
 const name=(v:string)=>v==='__untagged'?'Untagged':v.startsWith('type:')?TYPES.find(t=>t[0]===v.slice(5))?.[1]||v:v.startsWith('color:')?(v.slice(6)||'default')+' cards':'#'+v;
 const summary=!value.length?'Filter':value.length===1?name(value[0]):value.length+' filters';
 return <details ref={details} className={'pin-tag-filter format-palette'+(value.length?' is-active':'')} onToggle={e=>setOpen(e.currentTarget.open)}><summary aria-label={'Filter cards: '+summary}><Tags size={16}/><span>{summary}</span></summary><div ref={panel} className="palette-popover" role="group" aria-label="Filter pinned notes">
  <p className="pin-menu-heading">Types</p>
  {TYPES.map(([key,label])=><label key={key}><input type="checkbox" checked={value.includes('type:'+key)} onChange={()=>toggle('type:'+key)}/>{label}</label>)}
  <p className="pin-menu-heading">Colours</p>
  <div className="pin-menu-colours" role="group" aria-label="Filter by colour">{['',...PINBOARD_COLORS].map(color=><button type="button" key={color} data-bullet-color={color||undefined} className="pin-colour" aria-label={(color||'Default')+' cards'} aria-pressed={value.includes('color:'+color)} onClick={()=>toggle('color:'+color)}>{value.includes('color:'+color)&&<Check size={12}/>}</button>)}</div>
  <p className="pin-menu-heading">Tags</p>
  <div role="group" aria-label="Filter pinned notes by tag">{labels.map(label=><label key={label}><input type="checkbox" checked={value.includes(label)} onChange={()=>toggle(label)}/>#{label}</label>)}
  <label><input type="checkbox" checked={value.includes('__untagged')} onChange={()=>toggle('__untagged')}/>Untagged</label></div>
  {value.length>0&&<button type="button" onClick={()=>onChange([])}>Clear filters</button>}
 </div></details>;
}
export function Pinboard(p:Props){
 const owner=accountLocalKey('pinboard-draft'),[draft,setDraft]=useState<Draft>(()=>{try{const saved=JSON.parse(localStorage.getItem(owner)||'null');if(saved&&typeof saved.id==='string'&&typeof saved.title==='string'&&typeof saved.body==='string')return {...saved,checklist:saved.checklist===true,pinned:saved.pinned!==false,color:PINBOARD_COLORS.includes(saved.color)?saved.color:'',bodyFormatting:typeof saved.bodyFormatting==='string'?saved.bodyFormatting:''};}catch{}return emptyDraft();});
 const [query,setQuery]=useRememberedState('pinboard:query',''),[rememberedTags,setTags]=useRememberedState<string[]>('pinboard:tags',[]),[board,setBoardView]=useRememberedState('pinboard:board',''),[archive,setArchive]=useRememberedState('pinboard:archive',false);
 const [selecting,setSelecting]=useState(false),[picked,setPicked]=useState<Set<string>>(new Set()),[toast,setToast]=useState<{message:string;undo?:boolean;open?:string}|null>(null);
 const tags=Array.isArray(rememberedTags)?rememberedTags.filter(t=>typeof t==='string'):[],tag=tags.join(',');
 const [target,setTarget]=useState<string|null>(null),[compose,setCompose]=useState(false),[files,setFiles]=useState<File[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[help,setHelp]=useState(false),[format,setFormat]=useState(false),[limit,setLimit]=useState(24),[announcement,setAnnouncement]=useState('');
 const [unlocked,setUnlocked]=useState<Set<string>>(()=>new Set()),[lockRequest,setLockRequest]=useState<LockRequest|null>(null),lock=pinLock(p.doc);
 const hiddenPin=(id:string)=>isMaskedPin(p.doc,id)&&!unlocked.has(id);
 // Leaving the app or this Pinboard locks every masked note again.
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden'){setUnlocked(new Set());setTarget(t=>t&&isMaskedPin(p.doc,t)?null:t);}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[p.doc]);
 const composer=useRef<HTMLDivElement>(null),imageInput=useRef<HTMLInputElement>(null),saving=useRef(false),lastBranch=useRef(''),scroll=useRememberedScroll('pinboard:scroll:'+archive+':'+query+':'+tag);
 const all=useMemo<Node[]>(()=>pinnedNotes(p.doc),[p.doc.tables.bullets,p.doc.web.pinboard,p.doc.web.noteTimes]),idx=useMemo(()=>snapshotIndex(p.doc.tables.bullets),[p.doc.tables.bullets]);
 const branchRows=useMemo(()=>new Map(all.map(n=>[n.id,pinBranch(p.doc,n.id)])),[all,p.doc.tables.bullets]);
 const labels=useMemo<string[]>(()=>[...new Set(all.filter(n=>!hiddenPin(n.id)).flatMap(n=>cardTagKeys(n,branchRows.get(n.id)||[])))].sort(),[all,branchRows,unlocked,p.doc.web.pinboard]);
 const pinnedCount=useMemo(()=>all.filter(n=>!pinPresentation(p.doc,n.id).archived).length,[all,p.doc.web.pinboard]);
 const archivedCount=all.length-pinnedCount;
 // Filters: tags (any of), types (all of), colours (any of).
 const cardFilter=(n:Node)=>{const tagF=tags.filter(t=>!t.startsWith('type:')&&!t.startsWith('color:')),typeF=tags.filter(t=>t.startsWith('type:')).map(t=>t.slice(5)),colorF=tags.filter(t=>t.startsWith('color:')).map(t=>t.slice(6));
  const keys=cardTagKeys(n,branchRows.get(n.id)||[]);
  if(tagF.length&&!tagF.some(t=>t==='__untagged'?!keys.length:keys.includes(t)))return false;
  if(colorF.length&&!colorF.includes(pinPresentation(p.doc,n.id).color))return false;
  if(typeF.length){const types:any=cardTypes(p.doc,n.id);if(!typeF.every(t=>types[t]))return false;}
  return true;};
 const [layout,setLayout]=useRememberedState<'grid'|'list'>('pinboard:layout','grid');
 const boards=useMemo(()=>pinBoards(p.doc),[all,p.doc.web.pinboard]);
 const matches=useMemo<Node[]>(()=>{const q=query.trim().toLocaleLowerCase();return all.filter(n=>pinPresentation(p.doc,n.id).archived===archive&&(!hiddenPin(n.id)||!q&&!tags.length)&&(!board||cardBoard(n)===board)&&cardFilter(n)&&(!q||[n,...(branchRows.get(n.id)||[]).map(r=>r.node)].some(row=>row.text.toLocaleLowerCase().includes(q))));},[all,branchRows,p.doc.web.pinboard,archive,query,tag,board,p.doc.tables.bullets,p.doc.web.calendarEvents,p.doc.tables.media,unlocked]);
 const filtered=archive||!!query.trim()||!!tags.length,shown=matches.slice(0,limit),sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 const more=useInfiniteLimit(matches.length>limit,limit,()=>setLimit(n=>Math.min(matches.length,n+24)),400);
 const change=(update:(d:Workspace)=>Workspace)=>{setError('');try{p.onChange(update);}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const copyText=async()=>{try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(lastBranch.current);setAnnouncement('Text copied');}catch{setError('Select and copy the text normally.');}};
 const close=()=>{p.onEditEnd();setTarget(null);setFormat(false);};
 const selected=target?idx.byId.get(target):null;
 const selectedBranch:Node[]=selected?[selected,...pinBranch(p.doc,selected.id).map((r:any)=>r.node)]:[];
 const editedAt=selectedBranch.reduce((at,n)=>{const value=Number(p.doc.web.noteTimes?.[n.id]?.updatedAt||p.doc.web.noteTimes?.[n.id]?.createdAt)||0;return Number.isFinite(value)&&Math.abs(value)<=8.64e15?Math.max(at,value):at;},0);
 if(selected)lastBranch.current=selectedBranch.map(n=>n.text).join('\n');
 useEffect(()=>{try{if(draft.title||draft.body)localStorage.setItem(owner,JSON.stringify(draft));else localStorage.removeItem(owner);}catch{setError('Draft recovery is unavailable on this device. Keep this note open until it is saved.');}},[owner,draft]);
 useEffect(()=>{setLimit(24);},[query,tag,archive,board]);
 useEffect(()=>{if(board&&!boards.some(b=>b.key===board))setBoardView('');},[board,boards]);
 useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(null),toast.undo||toast.open?7000:3500);return()=>clearTimeout(timer);},[toast]);
 const notify=(message:string,undo=false)=>{setToast({message,undo});setAnnouncement(message);};
 useEffect(()=>{if(!announcement)return;const timer=setTimeout(()=>setAnnouncement(''),3500);return()=>clearTimeout(timer);},[announcement]);
 const create=async(draw=false)=>{
  if(!draft.title.trim()&&!draft.body.trim()&&!files.length&&!draw){setCompose(false);return;}
  if(saving.current||p.disabled)return;setError('');saving.current=true;setBusy(true);
  try{const id=await p.onCreate(draw&&!draft.title.trim()&&!draft.body.trim()?{...draft,title:'Drawing'}:draft,files);try{localStorage.removeItem(owner);}catch{setError('Note saved. This browser could not clear its local draft.');}setDraft(emptyDraft());setFiles([]);setCompose(false);if(draft.pinned===false){setToast({message:'Saved to Inbox (not pinned)',open:id});setAnnouncement('Saved to Inbox');}if(draw){setTarget(null);p.onDrawing?.(id);}}catch(e){setError(e instanceof Error?e.message:String(e));}finally{saving.current=false;setBusy(false);}
 };
 const moved=(update:(d:Workspace)=>Workspace,id:string)=>{let position=0,count=0;change(doc=>{const next=update(doc);position=cardPosition(next,id);count=pinnedNotes(next).filter((n:Node)=>!pinPresentation(next,n.id).archived).length;return next;});if(position)notify(`Moved to position ${position} of ${count}`,true);};
 const reorder=(id:string,targetId:string,after=false)=>{if(filtered)return;moved(doc=>reorderPin(doc,id,targetId,after),id);};
 const togglePick=(id:string)=>setPicked(prev=>{const next=new Set(prev);next.has(id)?next.delete(id):next.add(id);return next;});
 const endSelect=()=>{setSelecting(false);setPicked(new Set());};
 const bulk=(action:any,message:string)=>{const ids=[...picked];if(!ids.length)return;change(d=>bulkPins(d,ids,action));notify(`${message} ${ids.length} card${ids.length===1?'':'s'}`,true);endSelect();};
 const remove=p.onDelete?(ids:string[])=>{p.onDelete!(ids);notify(ids.length===1?'Moved to Trash':`Moved ${ids.length} items to Trash`,true);}:undefined;
 const unlock=(id:string)=>setUnlocked(prev=>new Set(prev).add(id));
 const relock=(id:string)=>{setUnlocked(prev=>{const next=new Set(prev);next.delete(id);return next;});if(target===id)close();setAnnouncement('Note locked');};
 const mask=(id:string)=>{const apply=()=>{change(d=>patchPin(d,id,{masked:true}));relock(id);notify('Note masked. Enter the password to see it.');};if(lock)apply();else setLockRequest({mode:'set',reason:'Choose a password for masked notes.',done:()=>{setLockRequest(null);apply();}});};
 const saveLock=(value:string)=>change(d=>setPinLock(d,value));
 const actions=(node:Node)=>({notify,onDelete:remove,onSchedule:p.onSchedule,boards,selecting,selected:picked.has(node.id),onSelect:togglePick,onStartSelect:(id:string)=>{setSelecting(true);setPicked(new Set([id]));},
  masked:isMaskedPin(p.doc,node.id),hidden:hiddenPin(node.id),onMask:mask,onRelock:relock,
  onUnmask:(id:string)=>{change(d=>patchPin(d,id,{masked:false}));notify('Mask removed',true);},
  onUnlock:(id:string,openIt:boolean)=>setLockRequest({mode:'unlock',done:()=>{setLockRequest(null);unlock(id);if(openIt){p.onEditEnd();setTarget(id);}}}),
  onChangePassword:()=>setLockRequest({mode:'change',done:()=>{setLockRequest(null);notify('Password changed');}})});
 useBackClose(compose,()=>{if(!busy)void create();});
 useEffect(()=>{if(!compose)return;const outside=(e:PointerEvent)=>{if(!saving.current&&!composer.current?.contains(e.target as globalThis.Node)&&!(e.target as HTMLElement).closest('dialog[open]'))void create();};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);});
 const openComposer=(checklist=false)=>{setArchive(false);setDraft({...draft,checklist:checklist||draft.checklist});setCompose(true);setError('');};
 // Keep's shortcuts: c new note, l new list, / search, j/k next or previous card, e archive, x select, Shift+? help.
 const searchBox=useRef<HTMLInputElement>(null);
 const onKey=(e:React.KeyboardEvent)=>{
  const t=e.target as HTMLElement;if(e.metaKey||e.ctrlKey||e.altKey||t.closest('input,textarea,[contenteditable=true],dialog,details[open],select'))return;
  const cards=[...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.pin-card-wrap')],at=cards.findIndex(c=>c.contains(document.activeElement)),card=cards[at],id=card?.dataset.pinId;
  const focus=(i:number)=>cards[Math.max(0,Math.min(cards.length-1,i))]?.querySelector<HTMLElement>('.pin-heading')?.focus();
  if(e.key==='c'){e.preventDefault();openComposer();}
  else if(e.key==='l'){e.preventDefault();openComposer(true);}
  else if(e.key==='/'){e.preventDefault();searchBox.current?.focus();}
  else if(e.key==='j'){e.preventDefault();focus(at+1);}
  else if(e.key==='k'){e.preventDefault();focus(at<0?0:at-1);}
  else if(e.key==='e'&&id&&!p.disabled){e.preventDefault();const was=pinPresentation(p.doc,id).archived;change(d=>patchPin(d,id,{archived:!was}));notify(was?'Card restored':'Card archived',true);focus(at);}
  else if(e.key==='x'&&id){e.preventDefault();if(!selecting)setSelecting(true);togglePick(id);}
  else if(e.key==='?'){e.preventDefault();setHelp(h=>!h);}
 };
 return <section className="pinboard" aria-label="Pinboard" ref={scroll} onKeyDown={onKey}>
  <h1 className="sr-only">Pinboard</h1>
  <div className="pinboard-compose" ref={composer}>
   {compose?<NoteComposer key={draft.id} draft={draft} setDraft={setDraft} files={files} setFiles={setFiles} busy={busy} disabled={p.disabled} error={error||p.saveError||''} onSave={()=>void create()} onKeep={()=>setCompose(false)} onDrawing={p.onDrawing?()=>void create(true):undefined}/>:<div className="pin-capture-bar">
    <button type="button" className="pin-capture-text" disabled={p.disabled} onClick={()=>openComposer()}>{draft.title||draft.body?'Resume note draft…':'Take a note…'}</button>
    <button type="button" aria-label="New checklist" title="New checklist" disabled={p.disabled} onClick={()=>openComposer(true)}><SquareCheck size={22}/></button>
    {p.onDrawing&&<button type="button" aria-label="New drawing" title="New drawing" disabled={p.disabled} onClick={()=>void create(true)}><Brush size={22}/></button>}
    {p.onVoice&&<button type="button" aria-label="New voice note" title="New voice note" disabled={p.disabled} onClick={()=>p.onVoice?.()}><Mic size={22}/></button>}
    <button type="button" aria-label="New image note" title="New image note" disabled={p.disabled} onClick={()=>imageInput.current?.click()}><ImagePlus size={22}/></button>
    <input ref={imageInput} type="file" aria-label="New note images" hidden accept="image/*" multiple onChange={e=>{setFiles([...files,...Array.from(e.target.files||[])]);e.target.value='';openComposer();}}/>
   </div>}
  </div>
  {help&&<aside className="pin-help-panel"><strong>Your notes, kept close.</strong><p>Pin any bullet with #pin or its action menu. Its children appear with it. Open a card to edit the original branch. New cards start in Inbox. Archive hides a card and its sidebar shortcut; Unpin removes #pin and keeps your note. #pin/Work puts a card on a Work board.</p><p><b>Shortcuts:</b> c new note · l new list · / search · j / k next or previous card · Enter open · e archive · x select · ? this help. On a phone, swipe a card sideways to archive it.</p></aside>}
  <div className="pinboard-sticky"><div className="pinboard-tools"><div className="pin-tabs" role="group" aria-label="Pinboard section"><button type="button" aria-pressed={!archive} onClick={()=>setArchive(false)}><Pin size={15}/>Pinned <span>{pinnedCount}</span></button><button type="button" aria-pressed={archive} onClick={()=>setArchive(true)}><Archive size={15}/>Archive{archivedCount>0&&<span>{archivedCount}</span>}</button></div>
   <label className="pin-search"><Search size={17}/><input ref={searchBox} type="search" aria-label="Search pinned notes" placeholder="Find a note…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(query)setQuery('');else e.currentTarget.blur();}}}/></label>
   <TagFilter labels={labels} value={tags} onChange={setTags}/>
   <button type="button" className="pin-tool-button pin-layout-toggle" aria-label={layout==='list'?'Grid view':'List view'} title={layout==='list'?'Grid view':'List view'} onClick={()=>setLayout(layout==='list'?'grid':'list')}>{layout==='list'?<LayoutGrid size={17}/>:<Rows3 size={17}/>}</button>
   <button type="button" className={'pin-tool-button'+(selecting?' is-active':'')} aria-pressed={selecting} aria-label="Select cards" title="Select cards" onClick={()=>selecting?endSelect():setSelecting(true)}><ListChecks size={17}/></button>
   <button type="button" className="pin-tool-button pin-help" aria-label="How Pinboard works" aria-expanded={help} title="How Pinboard works" onClick={()=>setHelp(!help)}><HelpCircle size={17}/></button></div>
  {boards.length>0&&!archive&&<div className="pin-boards" role="group" aria-label="Boards"><button type="button" aria-pressed={!board} onClick={()=>setBoardView('')}>All</button>{boards.map(b=><button key={b.key} type="button" aria-pressed={board===b.key} onClick={()=>setBoardView(b.key)}>{b.label} <span>{b.count}</span></button>)}</div>}</div>
  {filtered&&!archive&&!selecting&&<p className="pin-reorder-hint">Clear search and tag filters to reorder cards.</p>}
  {selecting&&<p className="pin-reorder-hint">Choose cards, then use the bar at the bottom.</p>}
  {error&&<p role="alert" className="pin-error">{error}</p>}
  {!matches.length&&<div className="pin-empty"><Pin size={30}/><h2>{query||tag||board?'No matching notes':archive?'Nothing archived':'Keep something close'}</h2><p>{query||tag||board?'Try another word or clear your filters.':archive?'Archived cards stay in their original notes.':'Pin a bullet and its children from any note, or create a card here.'}</p></div>}
  <DndContext sensors={sensors} collisionDetection={closestCenter} accessibility={{screenReaderInstructions:{draggable:'Press Space to pick up a card, use arrows to move, Space to drop, or Escape to cancel.'}}} onDragEnd={({active,over})=>{if(over&&active.id!==over.id){const a=matches.findIndex(n=>n.id===active.id),b=matches.findIndex(n=>n.id===over.id);reorder(String(active.id),String(over.id),a<b);}}}>
   <SortableContext items={shown.map(n=>n.id)} strategy={rectSortingStrategy}><div className={"pin-grid"+(layout==="list"?" is-list":"")}>{shown.map((node,i)=><Card key={node.id} {...p} node={node} index={i} total={matches.length} filtered={filtered} onChange={change} actions={actions(node)} onOpen={()=>{p.onEditEnd();setTarget(node.id);}} onMove={direction=>{if(direction==='top'||direction==='bottom'){moved(d=>moveToEdge(d,node.id,direction==='top'),node.id);return;}const other=matches[i+direction];if(other)reorder(node.id,other.id,direction>0);}}/>)}</div></SortableContext>
  </DndContext>
  {matches.length>limit&&<button type="button" className="pin-load-more" ref={el=>{more.current=el;}} onClick={()=>setLimit(n=>n+24)}>Show more notes</button>}
  <span className="sr-only" role="status">{announcement}</span>
  {selecting&&<div className="pin-select-bar" role="toolbar" aria-label="Selected cards"><strong>{picked.size} selected</strong>
   <button type="button" onClick={()=>setPicked(picked.size===matches.length?new Set():new Set(matches.map(n=>n.id)))}>{picked.size===matches.length&&matches.length?'Select none':'Select all'}</button>
   <ColourPicker disabled={p.disabled||!picked.size} value="" onChange={color=>bulk({kind:'color',color},color?'Coloured':'Cleared colour on')}/>
   <button type="button" aria-label={archive?'Restore selected cards':'Archive selected cards'} disabled={p.disabled||!picked.size} onClick={()=>bulk({kind:'archive',archived:!archive},archive?'Restored':'Archived')}>{archive?<ArchiveRestore size={17}/>:<Archive size={17}/>}<span>{archive?'Restore':'Archive'}</span></button>
   <button type="button" aria-label="Unpin selected cards" disabled={p.disabled||!picked.size} onClick={()=>bulk({kind:'unpin'},'Unpinned')}><Pin size={17}/><span>Unpin</span></button>
   {remove&&<button type="button" aria-label="Delete selected cards" disabled={p.disabled||!picked.size} onClick={()=>{const ids=[...picked];endSelect();remove(ids);}}><X size={17}/><span>Delete</span></button>}
   <button type="button" className="pin-select-done" onClick={endSelect}>Done</button></div>}
  {toast&&<div className="pin-toast" role="status"><span>{toast.message}</span>{toast.undo&&p.onUndo&&p.canUndo&&<button type="button" onClick={()=>{p.onUndo?.();setToast(null);setAnnouncement('Undone');}}>Undo</button>}{toast.open&&<button type="button" onClick={()=>{const id=toast.open!;setToast(null);p.onOpen(id);}}>Open</button>}<button type="button" aria-label="Dismiss" onClick={()=>setToast(null)}><X size={15}/></button></div>}
  {lockRequest&&<PinLockDialog request={lockRequest} lock={lock} doc={p.doc} owner={p.owner} onClose={()=>setLockRequest(null)} onSaveLock={saveLock} onForget={()=>{change(d=>removePinLock(d));setUnlocked(new Set());notify('Password removed. Masked notes are shown again.');}}/>}
  {target&&!hiddenPin(target)&&<PinDialog title="Pinned note" color={selected?pinPresentation(p.doc,target).color:undefined} onClose={close}>{selected?<>
   <button type="button" className="pin-editor-back" aria-label="Back to Pinboard" onClick={close}><ArrowLeft size={20}/></button>
   <button type="button" className="pin-editor-pin" aria-pressed={isPinned(selected)} aria-label={isPinned(selected)?'Unpin note':'Pin note'} title="Pin or unpin this note" disabled={p.disabled} onClick={()=>change(d=>setPinned(d,target,!isPinned(snapshotIndex(d.tables.bullets).byId.get(target))))}><Pin size={21} fill={isPinned(selected)?'currentColor':'none'}/></button>
   {error&&<p role="alert" className="pin-error pin-save-error">{error}</p>}
   {p.saveError&&<p role="alert" className="pin-error pin-save-error">{p.saveError} Your changes remain on this device. Close this note to review saving in Account settings.</p>}
   <div className="pin-editor-body">{p.renderEditor(target)}</div>
   <div className="pin-editor-date">{editedAt>0&&<span>Edited {new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(editedAt)}</span>}</div>
   {format&&p.renderFormat?.()}
   <footer className="pin-note-toolbar"><div className="pin-toolbar-actions" ref={el=>{if(el)requestAnimationFrame(()=>{el.scrollLeft=0;});}}>
    {p.renderFormat&&<button type="button" aria-label="Format note text" title="Format text" aria-expanded={format} disabled={p.disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>{setFormat(!format);if(!format)p.onFocusBody?.(target);}}><Type size={19}/></button>}
    <ColourPicker disabled={p.disabled} value={pinPresentation(p.doc,target).color} onChange={color=>change(d=>patchPin(d,target,{color}))}/>
    {p.onSchedule&&<button type="button" aria-label="Schedule note" title="Schedule note" disabled={p.disabled} onClick={()=>p.onSchedule?.(target)}><CalendarDays size={18}/></button>}
    {p.onDrawing&&<button type="button" aria-label="Add drawing" title="Drawing" disabled={p.disabled} onClick={()=>{const id=target;close();p.onDrawing?.(id);}}><Brush size={18}/></button>}
    {p.onImages&&<label className="pin-image-action" title="Add images"><ImagePlus size={19}/><input type="file" aria-label="Add images" accept="image/*" multiple disabled={p.disabled} onChange={e=>{p.onImages?.(target,Array.from(e.target.files||[]));e.target.value='';}}/></label>}
    <button type="button" aria-label={pinPresentation(p.doc,target).archived?'Restore card':'Archive card'} title="Archive" disabled={p.disabled} onClick={()=>{const was=pinPresentation(p.doc,target).archived;change(d=>patchPin(d,target,{archived:!was}));close();notify(was?'Card restored':'Card archived',true);}}><Archive size={19}/></button>
    <NoteMore><button type="button" onClick={()=>{close();p.onOpen(target);}}>Open original</button>{isMaskedPin(p.doc,target)?<button type="button" onClick={()=>relock(target)}>Lock again</button>:<button type="button" disabled={p.disabled} onClick={()=>{const id=target;close();mask(id);}}>Mask with password</button>}<button type="button" onClick={()=>{void copyText();}}>Copy text</button><p>{notePath(p.doc.tables.bullets,selected.parentId,idx)}</p></NoteMore>
    {p.onUndo&&<><button type="button" aria-label="Undo note edit" title="Undo" disabled={p.disabled||!p.canUndo} onMouseDown={e=>e.preventDefault()} onClick={()=>p.onUndo?.()}><Undo2 size={19}/></button><button type="button" aria-label="Redo note edit" title="Redo" disabled={p.disabled||!p.canRedo} onMouseDown={e=>e.preventDefault()} onClick={()=>p.onUndo?.(true)}><Redo2 size={19}/></button></>}
   </div><button type="button" className="pin-close-action" aria-label="Close note" onClick={close}>Close</button></footer>
  </>:<div className="pin-missing">{error&&<p role="alert" className="pin-error">{error}</p>}<h2>The source note is unavailable</h2><p>It may have moved to Trash. Your last available text is kept here for copying.</p><textarea aria-label="Recovered note text" readOnly value={lastBranch.current}/><button type="button" onClick={()=>{void copyText();}}><Copy size={16}/>Copy text</button><button type="button" onClick={close}>Close</button></div>}</PinDialog>}
 </section>;
}
