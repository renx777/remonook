import {bullet,marks,encode} from './domain.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {contentIndex} from './content-index.mjs';
import {hasTag,tagsInText,editText,bulletTagStyle,SYSTEM_TAGS} from './tags.mjs';
import {startInboxCapture} from './inbox.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {calendarEvents,saveCalendarEvent,removeCalendarEvent,localDate} from './calendar-events.mjs';
import {internalLink} from './relations.mjs';
export const PINBOARD_COLORS=['red','orange','yellow','green','teal','blue','purple','pink','gray'];
const pinTag=t=>t.key==='pin'||t.key.startsWith('pin/');
export const isPinned=node=>!!node&&!node.codeLanguage&&hasTag(node.text,'pin');
export const pinPresentation=(doc,id)=>{
 const p=doc.web.pinboard?.cards?.[id]||{};
 return {color:PINBOARD_COLORS.includes(p.color)?p.color:'',archived:p.archived===true,masked:p.masked===true,rank:Number.isFinite(p.rank)&&Math.abs(p.rank)<1e15?p.rank:null};
};
const compareIds=(a,b)=>a<b?-1:a>b?1:0;
export function pinnedNotes(doc){
 const seen=new Set();return doc.tables.bullets.filter(n=>{
  if(n.mirrorSourceId||!isPinned(n)||seen.has(n.id))return false;seen.add(n.id);return true;
 }).sort((a,b)=>rankOf(doc,a)-rankOf(doc,b)||compareIds(a.id,b.id));
}
const rankOf=(doc,node)=>pinPresentation(doc,node.id).rank??-Math.min(1e14,Number(doc.web.noteTimes?.[node.id]?.createdAt)||0);
export function patchPin(doc,id,patch){
 const idx=snapshotIndex(doc.tables.bullets),source=idx.byId.get(id)?.mirrorSourceId||id;
 if(!idx.byId.has(source))throw Error('The original note is no longer available.');
 const prior=doc.web.pinboard||{},cards=prior.cards||{};
 const value={...cards[source]};
 if(Object.hasOwn(patch,'color')){if(patch.color&&!PINBOARD_COLORS.includes(patch.color))throw Error('Choose a supported card colour.');value.color=patch.color||'';}
 if(Object.hasOwn(patch,'archived'))value.archived=patch.archived===true;
 if(Object.hasOwn(patch,'masked'))value.masked=patch.masked===true;
 if(Object.hasOwn(patch,'rank')){if(!Number.isFinite(patch.rank)||Math.abs(patch.rank)>=1e15)throw Error('This position could not be saved.');value.rank=patch.rank;}
 return {...doc,web:{...doc.web,pinboard:{...prior,version:1,cards:{...cards,[source]:value}}}};
}
function freshRank(doc){return pinnedNotes(doc).reduce((rank,n)=>Math.min(rank,rankOf(doc,n)),0)-1024;}
export function setPinned(doc,id,pinned){
 const idx=snapshotIndex(doc.tables.bullets),original=idx.byId.get(id),source=original?.mirrorSourceId||id,node=idx.byId.get(source);
 if(!node)throw Error('The original note is no longer available.');
 if(node.codeLanguage)throw Error('Pin the surrounding note instead of a code block.');
 const edits=pinned?(isPinned(node)?[]:[{start:node.text.length,end:node.text.length,text:(node.text&&!/\s$/.test(node.text)?' ':'')+'#pin'}]):tagsInText(node.text).filter(pinTag).map(t=>({start:t.start,end:t.end,text:''}));
 let next=edits.length?withNodes(doc,doc.tables.bullets.map(n=>n.id===source?{...n,...editText(n,edits,marks,encode)}:n)):doc;
 if(pinned)next=patchPin(next,source,{archived:false,...(!isPinned(node)?{rank:freshRank(doc)}:{})});
 return next;
}
/** Only the edited source is inspected; never scan the notebook on each keystroke. */
export function reconcilePinEdit(before,next,id){
 if(before===next)return next;
 const lookup=contentIndex(before.tables.bullets),at=lookup.slots.get(id),original=at===undefined?null:before.tables.bullets[at];
 const source=original?.mirrorSourceId||id,slot=lookup.slots.get(source);
 if(slot===undefined)return next;
 const old=before.tables.bullets[slot],node=next.tables.bullets[slot];
 if(old.text===node.text||(!old.text.includes('#')&&!node.text.includes('#'))||isPinned(old)||!isPinned(node))return next;
 return patchPin(next,source,{archived:false,rank:freshRank(before)});
}
export function reorderPin(doc,id,target,after=false){
 const nodes=pinnedNotes(doc).filter(n=>!pinPresentation(doc,n.id).archived);
 const at=nodes.findIndex(n=>n.id===id),over=nodes.findIndex(n=>n.id===target);
 if(at<0||over<0||id===target)return doc;
 const moved=nodes.splice(at,1)[0],to=nodes.findIndex(n=>n.id===target)+(after?1:0);nodes.splice(to,0,moved);
 const low=to?rankOf(doc,nodes[to-1]):rankOf(doc,nodes[to+1])-2048,high=to<nodes.length-1?rankOf(doc,nodes[to+1]):low+2048;
 const rank=(low+high)/2;
 if(rank>low&&rank<high)return patchPin(doc,id,{rank});
 // Re-space individual fields, never replace membership with an ordered array.
 let next=doc;for(let i=0;i<nodes.length;i++)next=patchPin(next,nodes[i].id,{rank:i*1024});return next;
}
export function pinBranch(doc,id){
 const idx=snapshotIndex(doc.tables.bullets),root=idx.byId.get(id);if(!root)return [];
 const result=[],seen=new Set(),stack=(idx.children.get(id)||[]).slice().reverse().map(node=>({node,depth:0}));
 while(stack.length){const row=stack.pop();if(seen.has(row.node.id))continue;seen.add(row.node.id);result.push(row);for(const node of (idx.children.get(row.node.id)||[]).slice().reverse())stack.push({node,depth:row.depth+1});}
 return result;
}
export const pinTitle=node=>editText(node,tagsInText(node.text).filter(pinTag).map(t=>({start:t.start,end:t.end,text:''})),marks,encode);
/** Keep draft formatting aligned while the ordinary textarea owns typing. */
export function editPinDraft(draft,text){
 const before=draft.body||'';let start=0,end=before.length,tail=text.length;
 while(start<end&&start<tail&&before[start]===text[start])start++;
 while(end>start&&tail>start&&before[end-1]===text[tail-1]){end--;tail--;}
 const next=editText({text:before,formatting:draft.bodyFormatting||''},[{start,end,text:text.slice(start,tail)}],marks,encode);
 return {...draft,body:next.text,bodyFormatting:next.formatting};
}
export function formatPinDraft(draft,start,end,style){
 if(!['BOLD','ITALIC','UNDERLINE','CODE'].includes(style))return draft;
 const length=draft.body.length;start=Math.max(0,Math.min(length,start));end=Math.max(start,Math.min(length,end));if(start===end){start=0;end=length;}if(!end)return draft;
 const prior=marks(draft.bodyFormatting||'',length),remove=prior.some(m=>m.style===style&&m.start<=start&&m.end>=end),next=[];
 for(const m of prior){if(m.style!==style||m.end<=start||m.start>=end){next.push(m);continue;}if(m.start<start)next.push({...m,end:start});if(m.end>end)next.push({...m,start:end});}
 if(!remove)next.push({start,end,style});return {...draft,bodyFormatting:encode(next)};
}
function draftRows({body='',bodyFormatting='',checklist=false}){
 const rows=checklist?[...body.matchAll(/[^\n]+/g)].filter(m=>m[0].trim()).map(m=>({text:m[0],start:m.index})):body.trim()?[{text:body,start:0}]:[];
 return rows.map(row=>{const prefix=checklist?row.text.match(/^\s*-?\s*\[[ xX]\]\s*/)?.[0]||'':'',start=row.start+prefix.length,end=row.start+row.text.length;
 return {text:row.text.slice(prefix.length),taskState:checklist?(/^\s*-?\s*\[[xX]\]/.test(row.text)?'DONE':'TODO'):'NONE',formatting:encode(marks(bodyFormatting,body.length).filter(m=>m.end>start&&m.start<end).map(m=>({...m,start:Math.max(start,m.start)-start,end:Math.min(end,m.end)-start})))};});
}
export function createPinnedNote(doc,draft,make=()=>crypto.randomUUID()){
 const {id,title='',body='',pinned=true,color=''}=draft,text=title.trim()||'Untitled note',rows=draftRows(draft);
 if(!title.trim()&&!body.trim())throw Error('Add some text or an image first.');
 const existing=doc.tables.bullets.find(n=>n.id===id);
 if(existing){const children=snapshotIndex(doc.tables.bullets).children.get(id)||[];if(pinTitle(existing).text.trim()!==pinTitle({text:text+(pinned?' #pin':''),formatting:''}).text.trim()||isPinned(existing)!==isPinned({text:text+(pinned?' #pin':'')})||pinPresentation(doc,id).color!==(PINBOARD_COLORS.includes(color)?color:'')||children.length!==rows.length||children.some((n,i)=>n.text!==rows[i].text||n.taskState!==rows[i].taskState||JSON.stringify(marks(n.formatting||'',n.text.length))!==JSON.stringify(marks(rows[i].formatting,rows[i].text.length))))throw Error('The earlier note is kept. This draft has changed; copy it before opening the existing note.');return {doc,id};}
 const capture=startInboxCapture(doc,id,text+(pinned?' #pin':''));
 const nodes=[...capture.doc.tables.bullets,...rows.map((row,position)=>bullet(make(),{parentId:id,position,...row}))];
 return {doc:patchPin(withNodes(capture.doc,nodes),id,{rank:freshRank(doc),archived:false,color:PINBOARD_COLORS.includes(color)?color:''}),id};
}
export function togglePinCheck(doc,id){
 const idx=snapshotIndex(doc.tables.bullets),source=idx.byId.get(id)?.mirrorSourceId||id,node=idx.byId.get(source);
 if(!node)throw Error('This checklist item is no longer available.');
 if(node.taskState!=='NONE')return withNodes(doc,doc.tables.bullets.map(n=>n.id===source?{...n,taskState:n.taskState==='DONE'?'TODO':'DONE'}:n));
 const style=bulletTagStyle(node.text);if(!style?.checkbox)return doc;
 const t=style.checkbox.tag,value=editText(node,[{start:t.start,end:t.end,text:'#'+(style.checkbox.done?'todo':'done')}],marks,encode);
 return withNodes(doc,doc.tables.bullets.map(n=>n.id===source?{...n,...value}:n));
}

// ---- Boards, labels, dates and bulk actions (December 2026) ----
const SYSTEM_KEYS=new Set(SYSTEM_TAGS.map(t=>t.key));
/** Tags shown as chips on a card: never #pin/#pin/<board> or system tags such as #views and #todo.
 *  Pass `rows` (from pinBranch) to include body/child bullet tags as well as the title. */
export function cardLabels(node,rows=[]){
 const seen=new Set(),out=[];
 for(const source of [node,...rows.map(r=>r.node||r)]){
  if(!source||source.codeLanguage)continue;
  for(const t of tagsInText(source.text)){
   if(pinTag(t)||SYSTEM_KEYS.has(t.key)||seen.has(t.key))continue;
   seen.add(t.key);out.push(t);
   if(out.length>=4)return out;
  }
 }
 return out;
}
/** All unique non-system, non-pin tag keys across a card's title and child bullets (for filtering). */
export function cardTagKeys(node,rows=[]){
 const keys=new Set();
 for(const source of [node,...rows.map(r=>r.node||r)]){
  if(!source||source.codeLanguage)continue;
  for(const t of tagsInText(source.text))if(!pinTag(t)&&!SYSTEM_KEYS.has(t.key))keys.add(String(t.key));
 }
 return [...keys];
}
/** The board of a card: the first #pin/<name>, or '' for the main board. */
export function cardBoard(node){const t=tagsInText(node.text).find(t=>t.key.startsWith('pin/'));return t?t.key.slice(4):'';}
/** Named boards in use, with their display labels and card counts (archived cards excluded). */
export function pinBoards(doc){
 const out=new Map();
 for(const n of pinnedNotes(doc)){if(pinPresentation(doc,n.id).archived)continue;const t=tagsInText(n.text).find(t=>t.key.startsWith('pin/'));if(!t)continue;const key=t.key.slice(4),b=out.get(key)||{key,label:t.raw.slice(5),count:0};b.count++;out.set(key,b);}
 return [...out.values()].sort((a,b)=>a.label.localeCompare(b.label));
}
const boardName=name=>String(name||'').trim().replace(/^#?pin\//i,'').replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40);
/** Moves a card to a named board ('' = main board) by rewriting its pin tag. */
export function setBoard(doc,id,name){
 const idx=snapshotIndex(doc.tables.bullets),source=idx.byId.get(id)?.mirrorSourceId||id,node=idx.byId.get(source);
 if(!node)throw Error('The original note is no longer available.');
 const board=boardName(name),tags=tagsInText(node.text).filter(pinTag);
 const tag='#pin'+(board?'/'+board:'');
 if(tags.length===1&&tags[0].raw===tag)return doc;
 const edits=tags.map((t,i)=>({start:t.start,end:t.end,text:i===0?tag:''}));
 if(!tags.length)edits.push({start:node.text.length,end:node.text.length,text:(node.text&&!/\s$/.test(node.text)?' ':'')+tag});
 return withNodes(doc,doc.tables.bullets.map(n=>n.id===source?{...n,...editText(n,edits,marks,encode)}:n));
}
/** Date chip for a card from its bullet date: {label, state:'overdue'|'today'|'soon'|'later'}. */
export function dateChip(node,today=new Date()){
 const d=String(node?.dueDate||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;
 const day=s=>Math.round(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5);
 const t=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`,diff=day(d)-day(t);
 const label=diff===0?'Today':diff===1?'Tomorrow':diff===-1?'Yesterday':new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',...(d.slice(0,4)!==t.slice(0,4)?{year:'numeric'}:{})}).format(new Date(d+'T12:00:00'));
 const done=node.taskState==='DONE';
 return {label,date:d,state:done?'later':diff<0?'overdue':diff===0?'today':diff<=7?'soon':'later'};
}
/** Preview rows with checked top-level items (and their children) moved to the end; returns {open, checked}. */
export function foldChecked(rows){
 const open=[],checked=[];let inDone=false;
 for(const row of rows){if(row.depth===0)inDone=row.node.taskState==='DONE';(inDone?checked:open).push(row);}
 return {open,checked,count:checked.filter(r=>r.depth===0).length};
}
/** Moves a card to the very top or bottom of the board. */
export function moveToEdge(doc,id,top=true){
 const nodes=pinnedNotes(doc).filter(n=>!pinPresentation(doc,n.id).archived&&n.id!==id);if(!nodes.length)return doc;
 const rank=top?Math.min(...nodes.map(n=>rankOf(doc,n)))-1024:Math.max(...nodes.map(n=>rankOf(doc,n)))+1024;
 return patchPin(doc,id,{rank});
}
/** One change for several cards: colour, archive, unpin or move to a board. */
export function bulkPins(doc,ids,action){
 let next=doc;
 for(const id of ids){
  if(action.kind==='color')next=patchPin(next,id,{color:action.color||''});
  else if(action.kind==='archive')next=patchPin(next,id,{archived:action.archived!==false});
  else if(action.kind==='unpin')next=setPinned(next,id,false);
  else if(action.kind==='board')next=setBoard(next,id,action.board||'');
 }
 return next;
}
/** 1-based position of a card among the visible, non-archived cards. */
export const cardPosition=(doc,id)=>pinnedNotes(doc).filter(n=>!pinPresentation(doc,n.id).archived).findIndex(n=>n.id===id)+1;

// ---- Keep-style tools (December 2026): copy, checklist tools, reminders, type and colour filters ----
/** A copy of the card's branch next to the original, with the same colour. Attachments stay with the original. */
export function duplicatePin(doc,id,make=()=>crypto.randomUUID()){
 const idx=snapshotIndex(doc.tables.bullets),source=idx.byId.get(id)?.mirrorSourceId||id,root=idx.byId.get(source);
 if(!root)throw Error('The original note is no longer available.');
 const ids=new Map(),fresh=old=>{if(!ids.has(old))ids.set(old,make());return ids.get(old);};
 const copy=(n,parentId,position)=>({...n,id:fresh(n.id),parentId,position,mirrorSourceId:undefined,mirrorRootId:undefined});
 const siblings=idx.children.get(root.parentId)||[],after=siblings.filter(n=>n.position>root.position);
 const nodes=doc.tables.bullets.map(n=>after.some(a=>a.id===n.id)?{...n,position:n.position+1}:n);
 const out=[copy(root,root.parentId,root.position+1)];
 for(const row of pinBranch(doc,source))out.push(copy(row.node,fresh(row.node.parentId),row.node.position));
 const newId=ids.get(source),p=pinPresentation(doc,source),copied=patchPin(withNodes(doc,[...nodes,...out]),newId,{color:p.color,rank:rankOf(doc,root),archived:false,masked:p.masked});
 return {doc:pinPresentation(doc,source).archived?copied:reorderPin(copied,newId,source,true),id:newId};
}
/** Show checkboxes on the card's direct children (or hide them). Deeper rows are left alone. */
export function setChecklist(doc,id,on){
 const idx=snapshotIndex(doc.tables.bullets),source=idx.byId.get(id)?.mirrorSourceId||id,kids=new Set((idx.children.get(source)||[]).filter(n=>!n.codeLanguage&&n.blockStyle!=='divider').map(n=>n.id));
 return withNodes(doc,doc.tables.bullets.map(n=>!kids.has(n.id)?n:on?(n.taskState==='NONE'?{...n,taskState:'TODO'}:n):(n.taskState!=='NONE'?{...n,taskState:'NONE'}:n)));
}
export const hasChecklist=(doc,id)=>pinBranch(doc,id).some(r=>r.depth===0&&r.node.taskState!=='NONE');
export function uncheckAll(doc,id){const ids=new Set(pinBranch(doc,id).filter(r=>r.node.taskState==='DONE').map(r=>r.node.id));return ids.size?withNodes(doc,doc.tables.bullets.map(n=>ids.has(n.id)?{...n,taskState:'TODO'}:n)):doc;}
/** Checked direct children (with their branches), for "Delete checked items" through Trash. */
export const checkedItems=(doc,id)=>pinBranch(doc,id).filter(r=>r.depth===0&&r.node.taskState==='DONE').map(r=>r.node.id);
export const pinReminderId=id=>'pin-reminder-'+id;
export const cardReminder=(doc,id)=>calendarEvents(doc).find(e=>e.id===pinReminderId(id))||null;
/** A Calendar reminder for the card (date, optional time), shown and delivered like other reminders. */
export function setPinReminder(doc,id,{date,time=''}){
 const node=snapshotIndex(doc.tables.bullets).byId.get(id);if(!node)throw Error('The original note is no longer available.');
 const prior=cardReminder(doc,id),title=(pinTitle(node).text.replace(/\s+/g,' ').trim()||'Pinned note').slice(0,160);
 return saveCalendarEvent(doc,{...(prior||{kind:'other',repeat:'none',leadDays:0,countdown:false}),id:prior?.id,title,notes:internalLink(node),date,time},()=>pinReminderId(id));
}
export const clearPinReminder=(doc,id)=>cardReminder(doc,id)?removeCalendarEvent(doc,pinReminderId(id)):doc;
/** Keep's quick reminder choices, relative to `now`. */
export function reminderChoices(now=new Date()){
 const at=(days,h)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+days,h);return {date:localDate(d),time:`${String(h).padStart(2,'0')}:00`};};
 const monday=((8-now.getDay())%7)||7;
 return [...(now.getHours()<18?[{label:'Later today',...at(0,18)}]:[]),{label:'Tomorrow',...at(1,8)},{label:'Next week',...at(monday,8)}];
}
/** Keep-style search filters: card types and colours. */
export function cardTypes(doc,id){
 const rows=pinBranch(doc,id),ids=new Set([id,...rows.map(r=>r.node.mirrorSourceId||r.node.id)]),node=snapshotIndex(doc.tables.bullets).byId.get(id);
 const text=[node?.text||'',...rows.map(r=>r.node.text)].join('\n');
 return {list:rows.some(r=>r.node.taskState!=='NONE'),images:doc.tables.media.some(m=>ids.has(m.bulletId)&&String(m.mimeType).startsWith('image/')),links:/https?:\/\//.test(text),reminders:!!node?.dueDate||!!cardReminder(doc,id)};
}
