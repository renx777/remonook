import {bullet,marks,encode} from './domain.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {contentIndex} from './content-index.mjs';
import {hasTag,tagsInText,editText,bulletTagStyle} from './tags.mjs';
import {startInboxCapture} from './inbox.mjs';
import {withNodes} from './workspace-nodes.mjs';
export const PINBOARD_COLORS=['red','orange','yellow','green','teal','blue','purple','pink','gray'];
const pinTag=t=>t.key==='pin'||t.key.startsWith('pin/');
export const isPinned=node=>!!node&&!node.codeLanguage&&hasTag(node.text,'pin');
export const pinPresentation=(doc,id)=>{
 const p=doc.web.pinboard?.cards?.[id]||{};
 return {color:PINBOARD_COLORS.includes(p.color)?p.color:'',archived:p.archived===true,rank:Number.isFinite(p.rank)&&Math.abs(p.rank)<1e15?p.rank:null};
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
