import {isPageBody} from './pages.mjs';
// Values live in Traits bullets. Definitions and receipts never replace note text.
import {bullet,marks,encode} from './domain.mjs';
import {tagsInText,isTagQuery,tagKey,SYSTEM_TAGS} from './tags.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';

export const SUPER_TYPES=['text','number','checkbox','date','datetime','url','select','multiselect','note','notes'];
const safe=s=>typeof s==='string'&&s.length>0&&s.length<=200&&!['__proto__','constructor','prototype'].includes(s);
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const uid=()=>crypto.randomUUID();
function appliedReceipts(n){try{const value=typeof n.supertagApplied==='string'?JSON.parse(n.supertagApplied):n.supertagApplied;return plain(value)?{...value}:{};}catch{return {};}}
function withSuperRows(doc,nodes){const extra=['traitFieldId','supertagApplied','supertagSeed','traitsBlock'].filter(key=>nodes.some(n=>n[key]!==undefined));return {...doc,columns:{...doc.columns,bullets:[...new Set([...(doc.columns?.bullets||[]),...extra])]},tables:{...doc.tables,bullets:nodes}};}
const cache=new WeakMap();
const schemaCache=new WeakMap(),fieldCache=new WeakMap(),memberCache=new WeakMap();
const rowPattern=/^\s*([^:\n]{1,64}?)\s*::?(?:[ \t]+([\s\S]*))?$/;
export const superRow=n=>{const m=rowPattern.exec(n?.text||'');return m?{name:m[1].trim(),value:(m[2]||'').trim()}:null;};
const block=n=>n&&(n.traitsBlock||/^\s*traits\s*:?\s*$/i.test(n.text))&&!n.codeLanguage;
const keyOf=s=>String(s||'').trim().toLocaleLowerCase();
export const superStore=doc=>doc.web?.supertags?.version===1?doc.web.supertags:null;
function resolve(entry){
 const out={id:entry.id},bindings={},parents={};
 for(const [,r]of Object.entries(entry.revisions||{}).filter(([,r])=>plain(r)&&Number.isSafeInteger(r.at)&&plain(r.patch)).sort(([a,x],[b,y])=>x.at-y.at||a.localeCompare(b))){
  for(const [k,v]of Object.entries(r.patch)){if(k==='fieldChanges'&&plain(v)){for(const [id,p]of Object.entries(v))if(safe(id)&&plain(p))bindings[id]={...bindings[id],...p};}else if(k==='parentChanges'&&plain(v)){for(const [id,p]of Object.entries(v))if(safe(id)&&plain(p))parents[id]={...parents[id],...p};}else if(!['__proto__','constructor','prototype','id'].includes(k))out[k]=v;}
 }
 if(Object.keys(bindings).length)out.fields=Object.entries(bindings).filter(([,f])=>f.active).sort(([a,x],[b,y])=>(x.order||0)-(y.order||0)||a.localeCompare(b)).map(([id,{active,order,...config}])=>({id,...config}));
 if(Object.keys(parents).length)out.parents=Object.entries(parents).filter(([,p])=>p.active).sort(([a,x],[b,y])=>(x.order||0)-(y.order||0)||a.localeCompare(b)).map(([id])=>id);
 return out;
}
/** @returns {{tags:any[], fields:any[], byKey:Map<string,any>, byId:Map<string,any>, fieldById:Map<string,any>}} */
export function superRegistry(doc){
 const store=superStore(doc);if(!store)return {tags:[],fields:[],byKey:new Map(),byId:new Map(),fieldById:new Map()};
 if(cache.has(store))return cache.get(store);
 const fields=Object.entries(store.fields||{}).filter(([id,x])=>safe(id)&&plain(x)).map(([id,x])=>resolve({...x,id})).filter(f=>safe(f.id)&&typeof f.name==='string'&&f.name.length<=64&&SUPER_TYPES.includes(f.type)&&!f.archived).map(f=>({...f,options:Array.isArray(f.options)?f.options.filter(x=>typeof x==='string'&&x.length<=120).slice(0,128):[]}));
 const tags=Object.entries(store.tags||{}).filter(([id,x])=>safe(id)&&plain(x)).map(([id,x])=>resolve({...x,id})).filter(t=>typeof t.key==='string'&&isTagQuery('#'+t.key)&&!t.archived).map(t=>({...t,fields:Array.isArray(t.fields)?t.fields.filter(f=>plain(f)&&safe(f.id)):[],parents:Array.isArray(t.parents)?t.parents.filter(safe):[],template:Array.isArray(t.template)?t.template.filter(plain):[],actions:Array.isArray(t.actions)?t.actions.filter(plain):[]}));
 const byKey=new Map();for(const t of tags.sort((a,b)=>a.id.localeCompare(b.id)))if(!byKey.has(t.key))byKey.set(t.key,t);
 const result={tags,fields,byKey,byId:new Map(tags.map(t=>[t.id,t])),fieldById:new Map(fields.map(f=>[f.id,f]))};cache.set(store,result);return result;
}
function revise(doc,kind,id,patch,make=uid,now=Date.now()){
 if(doc.web?.supertags&&doc.web.supertags.version!==1)throw Error('Update RemoNook to edit these supertags. Your data is kept.');
 if(!safe(id)||!plain(patch))throw Error('Invalid definition');
 const s=superStore(doc)||{version:1,tags:{},fields:{}},entry=s[kind]?.[id]||{id,revisions:{}};
 const at=Math.max(now,0,...Object.values(entry.revisions||{}).map(r=>Number.isSafeInteger(r?.at)?r.at+1:0));
 return {...doc,web:{...doc.web,supertags:{...s,[kind]:{...s[kind],[id]:{...entry,revisions:{...entry.revisions,[make()]:{at,patch}}}}}}};
}
/** @returns {any} */
export function saveSuperField(doc,id,patch,make=uid){
 const prev=superRegistry(doc).fieldById.get(id),next={...prev,...patch};
 if(typeof next.name!=='string'||!next.name.trim()||next.name.length>64||next.name.includes(':')||!SUPER_TYPES.includes(next.type))throw Error('Choose a field name up to 64 characters and a supported type.');
 if(next.options&&(!Array.isArray(next.options)||next.options.length>128||next.options.some(x=>typeof x!=='string'||!x.trim()||x.length>120)))throw Error('Use up to 128 named options.');
 // Capture unambiguous legacy rows before a name change so their identity survives it.
 if(prev&&'name'in patch&&patch.name!==prev.name){let nodes=doc.tables.bullets;const bindings=new Map();for(const n of nodes){const f=superFields(doc,n.id).find(f=>f.id===id);if(f?.row&&!f.row.traitFieldId)bindings.set(f.row.id,id);}if(bindings.size)doc=withSuperRows(doc,nodes.map(n=>bindings.has(n.id)?{...n,traitFieldId:bindings.get(n.id)}:n));}
 return revise(doc,'fields',id,{...patch,...('name'in patch?{name:patch.name.trim()}:{})},make);
}
/** @returns {any} */
export function saveSupertag(doc,id,patch,make=uid){
 const reg=superRegistry(doc),next={...reg.byId.get(id),...patch};
 if(!isTagQuery('#'+next.key)||SYSTEM_TAGS.some(t=>t.key===tagKey(next.key)))throw Error('Use an ordinary tag name, not a reserved system tag.');
 if(reg.tags.some(t=>t.id!==id&&t.key===tagKey(next.key)))throw Error('This tag already has a supertag definition.');
 if(!Array.isArray(next.fields||[])||(next.fields||[]).length>64)throw Error('Use up to 64 fields per supertag.');
 if((next.fields||[]).some(f=>typeof f.default==='string'&&f.default.length>8000))throw Error('Use up to 8,000 characters in a default field value.');
 if((next.parents||[]).length>8)throw Error('Use up to eight parent supertags.');
 const visits=(at,seen=new Set())=>{if(at===id)return true;if(seen.has(at))return false;seen.add(at);return (reg.byId.get(at)?.parents||[]).some(p=>visits(p,seen));};
 if((next.parents||[]).some(p=>visits(p)))throw Error('Supertag inheritance cannot contain a cycle.');
 if(next.template){if(!Array.isArray(next.template)||next.template.length>300||new TextEncoder().encode(JSON.stringify(next.template)).length>64000)throw Error('Use a text template with up to 300 bullets and 64 KB of content.');const keys=new Set();for(const n of next.template){if(!plain(n)||!safe(n.key)||keys.has(n.key)||typeof n.text!=='string'||n.text.length>64000||n.parent&&!keys.has(n.parent))throw Error('Use a text template with unique keys and parents before children.');keys.add(n.key);}}
 if((next.actions||[]).length>20)throw Error('Use up to 20 actions.');
 const changes={...patch,...('key'in patch?{key:tagKey(patch.key)}:{})};
 if('fields'in changes){const before=new Map((reg.byId.get(id)?.fields||[]).map((f,i)=>[f.id,{...f,order:i,active:true}])),after=new Map(changes.fields.map((f,i)=>[f.id,{...f,order:i,active:true}]));changes.fieldChanges={};for(const fid of new Set([...before.keys(),...after.keys()])){const old=before.get(fid)||{},n=after.get(fid)||{active:false},p={};for(const k of Object.keys(n))if(k!=='id'&&JSON.stringify(old[k])!==JSON.stringify(n[k]))p[k]=n[k];if(Object.keys(p).length)changes.fieldChanges[fid]=p;}delete changes.fields;}
 if('parents'in changes){const before=reg.byId.get(id)?.parents||[],after=changes.parents;changes.parentChanges={};for(const pid of new Set([...before,...after])){const n={active:after.includes(pid),order:after.indexOf(pid)};if(!before.includes(pid)||!n.active||before.indexOf(pid)!==n.order)changes.parentChanges[pid]=n;}delete changes.parents;}
 return revise(doc,'tags',id,changes,make);
}
/** @returns {{fields:any[],templates:any[],actions:any[],defaultChild:string,ancestors:Set<string>}} */
export function effectiveSuper(doc,id){
 const store=superStore(doc);let cached=store&&schemaCache.get(store);if(cached?.has(id))return cached.get(id);if(store&&!cached){cached=new Map();schemaCache.set(store,cached);}
 const reg=superRegistry(doc),fields=new Map(),templates=[],actions=[],visiting=new Set(),visited=new Set();let defaultChild='';
 const visit=(at,depth=0)=>{if(depth>32||visiting.has(at)||visited.has(at))return;const t=reg.byId.get(at);if(!t)return;visiting.add(at);
  // Later parents are visited first: the first parent's explicit settings win.
  for(const p of [...(Array.isArray(t.parents)?t.parents:[])].reverse())visit(p,depth+1);
  for(const f of Array.isArray(t.fields)?t.fields:[]){const def=reg.fieldById.get(f.id);if(def)fields.set(f.id,{...def,...fields.get(f.id),...f});}
  if(Array.isArray(t.template))templates.push({id:t.id,nodes:t.template});
  if(Array.isArray(t.actions))for(const a of t.actions)if(safe(a.id)&&['set','tag','template','open'].includes(a.type))actions.push({...a,origin:t.id});
  if(t.defaultChild!==undefined)defaultChild=t.defaultChild;
  visiting.delete(at);visited.add(at);
 };visit(id);const result={fields:[...fields.values()],templates,actions,defaultChild,ancestors:visited};cached?.set(id,result);return result;
}
export function nodeSupertags(doc,node){
 if(!node||isPageBody(node)||node.mirrorSourceId||node.codeLanguage||node.blockStyle==='divider'||block(node)||!node.text.includes('#'))return [];
 const reg=superRegistry(doc),code=marks(node.formatting||'',node.text.length).filter(m=>m.style==='CODE');
 return tagsInText(node.text).filter(t=>!code.some(m=>m.start<=t.start&&m.end>=t.end)).flatMap(t=>reg.byKey.has(t.key)?[reg.byKey.get(t.key)]:[]).sort((a,b)=>a.id.localeCompare(b.id));
}
// A shelf lends its schema one level down. No literal tag or template is copied.
function childTraitTags(doc,node){
 if(!node?.parentId || isPageBody(node) || !node.text.trim() || node.mirrorSourceId || node.supertagSeed || node.codeLanguage || node.blockStyle==='divider' || block(node))return [];
 const parent=snapshotIndex(doc.tables.bullets).byId.get(node.parentId);
 return nodeSupertags(doc,parent).filter(tag=>tag.childTraits!==false && !effectiveSuper(doc,tag.id).defaultChild);
}
/** @returns {any[]} */
export function superFields(doc,id){
 const store=superStore(doc);if(!store)return [];let stores=fieldCache.get(doc.tables.bullets);if(!stores){stores=new WeakMap();fieldCache.set(doc.tables.bullets,stores);}let cached=stores.get(store);if(!cached){cached=new Map();stores.set(store,cached);}if(cached.has(id))return cached.get(id);
 const idx=snapshotIndex(doc.tables.bullets),n=idx.byId.get(id);if(!n)return [];const owner=idx.byId.get(n.mirrorSourceId||id);if(!owner)return [];const fields=new Map();
 const direct=nodeSupertags(doc,owner);
 for(const t of [...direct,...childTraitTags(doc,owner)])for(const f of effectiveSuper(doc,t.id).fields)if(!fields.has(f.id))fields.set(f.id,{...f,origin:t.key,fromParent:!direct.includes(t)});
 const rows=(idx.children.get(owner.id)||[]).filter(block).flatMap(b=>idx.children.get(b.id)||[]),names=new Map();for(const f of fields.values())names.set(keyOf(f.name),(names.get(keyOf(f.name))||0)+1);
 const result=[...fields.values()].map(f=>{const bound=rows.filter(r=>r.traitFieldId===f.id),unbound=rows.filter(r=>!r.traitFieldId&&keyOf(superRow(r)?.name)===keyOf(f.name));const row=bound[0]||((names.get(keyOf(f.name))===1&&unbound.length===1)?unbound[0]:null);const value=row?superRow(row)?.value??row.text:'';return {...f,row:row||null,value,valid:validSuperValue(f,value),ambiguous:!row&&unbound.length>0};});cached.set(id,result);return result;
}
export function validSuperValue(field,value){
 if(value==='')return !field.required;const v=String(value);
 switch(field.type){
 case 'number':return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v));
 case 'checkbox':return /^(true|false|yes|no)$/i.test(v);
 case 'date':return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 case 'datetime':return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)&&Number.isFinite(Date.parse(v));
 case 'url':try{return ['http:','https:'].includes(new URL(v).protocol);}catch{return false;}
 case 'select':return (field.options||[]).includes(v);
 case 'multiselect':try{return Array.isArray(JSON.parse(v))&&JSON.parse(v).every(x=>(field.options||[]).includes(x));}catch{return false;}
 case 'note':return /^\[\[[^\n]*\|[^\n]+\]\]$/.test(v);
 case 'notes':return v.split('\n').every(x=>/^\[\[[^\n]*\|[^\n]+\]\]$/.test(x));
 default:return true;
 }
}
export function superCreationRow(raw){try{if(typeof raw!=='string'||raw.length>512000)return null;const s=JSON.parse(raw),n=s?.v===1?s.row:null;return n&&safe(n.id)&&n.id.startsWith('st:')&&typeof n.text==='string'&&n.text.length<=64000&&typeof n.formatting==='string'&&Number.isFinite(n.position)&&(n.parentId===null||safe(n.parentId))?n:null;}catch{return null;}}
export function superCreationActor(id,raw){let h=14695981039346656037n;for(const c of 'supertag-v1\n'+id+'\n'+raw){h^=BigInt(c.codePointAt(0));h=BigInt.asUintN(64,h*1099511628211n);}return Number(h&((1n<<52n)-1n))+2**52;}
// Frozen v1 identity: bounded even for deeply nested generated notes.
function stableId(...parts){let a=14695981039346656037n,b=7809847782465536322n;for(const c of JSON.stringify(parts)){const n=BigInt(c.codePointAt(0));a=BigInt.asUintN(64,(a^n)*1099511628211n);b=BigInt.asUintN(64,(b^n)*14029467366897019727n);}return 'st:'+a.toString(16).padStart(16,'0')+b.toString(16).padStart(16,'0');}
export function newSupertagId(key,doc){key=tagKey(String(key).trim());for(let generation=0;;generation++){const id=generation?stableId('tag-definition-v1',key,generation):stableId('tag-definition-v1',key),entry=superStore(doc||{})?.tags?.[id];if(!entry||resolve({...entry,id}).key===key)return id;}}
const generated=(id,data)=>{const row=bullet(id,data);return {...row,supertagSeed:JSON.stringify({v:1,row})};};
function traitsBlock(nodes,id){return nodes.find(n=>n.parentId===id&&block(n));}
function ensureBlock(nodes,id){let b=traitsBlock(nodes,id);if(!b){b=generated(stableId(id,'traits'),{parentId:id,position:-1,text:'Traits'});b={...b,traitsBlock:true};nodes.push(b);}return b;}
/** @returns {any} */
export function setSuperValue(doc,id,fieldId,value){
 if(typeof value!=='string'||value.length>8000)throw Error('Use up to 8,000 characters per field. Your draft is kept.');
 const n=snapshotIndex(doc.tables.bullets).byId.get(id),owner=n?.mirrorSourceId||id;if(!n)throw Error('This note was removed. Your draft is kept.');
 const f=superFields(doc,owner).find(f=>f.id===fieldId);if(!f)throw Error('This field is no longer part of the note.');if(f.ambiguous)throw Error('Multiple existing fields share this name. Bind a field explicitly before editing.');
 const nodes=doc.tables.bullets.slice();let row=f.row;
 if(row){const at=nodes.findIndex(n=>n.id===row.id);nodes[at]={...row,text:f.name+': '+value,traitFieldId:fieldId};}
 else{const b=ensureBlock(nodes,owner);row=generated(stableId(owner,'field',fieldId),{parentId:b.id,position:nodes.filter(n=>n.parentId===b.id).length,text:f.name+': '+value});nodes.push({...row,traitFieldId:fieldId});}
 return withSuperRows(doc,nodes);
}
function initialized(doc,n,f,now){
 const init=f.initialize||'literal',date=new Date(now),local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString();
 if(init==='today')return local.slice(0,10);if(init==='now')return local.slice(0,16);
 if(init==='created')return new Date(doc.web.noteTimes?.[n.id]?.createdAt||now).toISOString().slice(0,10);
 if(init==='parent'){return superFields(doc,n.parentId).find(x=>x.id===f.parentField)?.value||'';}
 return typeof f.default==='string'?f.default:'';
}
function addTemplate(doc,n,tagId,template,nodes){
 const ids=new Map(template.map((x,i)=>[x.key||String(i),stableId(n.id,'template',tagId,x.key||String(i))]));
 let pos=nodes.filter(x=>x.parentId===n.id).reduce((v,x)=>Math.max(v,x.position+1),0);
 for(let i=0;i<template.length;i++){const x=template[i],id=ids.get(x.key||String(i));if(nodes.some(y=>y.id===id))continue;const parent=x.parent?ids.get(x.parent):n.id;if(!parent)continue;
 const when=new Date(doc.web.noteTimes?.[n.id]?.createdAt||Date.now()),local=new Date(when.getTime()-when.getTimezoneOffset()*60000).toISOString();
 const original=String(x.text||''),replacements=[...original.matchAll(/\{\{(title|date|time)\}\}|\[\[([^|]+)\|@template\/([^\]]+)\]\]/g)].map(m=>({start:m.index,end:m.index+m[0].length,value:m[1]?(m[1]==='title'?n.text.replace(/\s*#[\p{L}\p{N}_/-]+/gu,''):m[1]==='date'?local.slice(0,10):local.slice(11,16)):`[[${m[2]}|${ids.get(m[3])||m[3]}]]`}));
 let text=original;for(const r of [...replacements].reverse())text=text.slice(0,r.start)+r.value+text.slice(r.end);
 const shift=(at,end)=>{let delta=0;for(const r of replacements){if(at<=r.start)break;if(at<r.end)return r.start+delta+(end?r.value.length:0);delta+=r.value.length-(r.end-r.start);}return at+delta;};
 const formatting=replacements.length?encode(marks(x.formatting||'',original.length).map(m=>({...m,start:shift(m.start,false),end:shift(m.end,true)}))):x.formatting||'';
 nodes.push(generated(id,{parentId:parent,position:x.parent?i:pos++,text,formatting,...Object.fromEntries(['kind','listType','blockStyle','codeLanguage','taskState'].filter(k=>x[k]!==undefined).map(k=>[k,k==='taskState'&&x[k]==='DONE'?'TODO':x[k]]))}));}
}
/** Explicit application to a set of sources; repeat calls never reinsert template content. */
/** @returns {any} */
export function applySupertags(doc,ids,{fillMissing=false,now=Date.now()}={}){
 if(!superStore(doc))return doc;if(ids.length>500)throw Error('Choose up to 500 notes per bulk action.');let next=doc;const seen=new Set();let addedBytes=0,addedCount=0;
 for(const input of ids){const idx=snapshotIndex(next.tables.bullets),ref=idx.byId.get(input),id=ref?.mirrorSourceId||input;if(seen.has(id))continue;seen.add(id);const n=idx.byId.get(id);if(!n)continue;
  const direct=nodeSupertags(next,n);
  const inherited=childTraitTags(next,n);
  const tags=[...direct,...inherited.filter(t=>!direct.some(d=>d.id===t.id))];if(!tags.length)continue;let receipts=appliedReceipts(n),nodes=next.tables.bullets.slice(),changed=false;
  for(const t of tags){const own=direct.includes(t),receipt=own?t.id:'child:'+t.id;
   if(receipts[receipt]&&!fillMissing)continue;const effective=effectiveSuper(next,t.id);
   for(const f of effective.fields){const view=superFields({...next,tables:{...next.tables,bullets:nodes}},id).find(x=>x.id===f.id);if(view?.row){if(!view.row.traitFieldId)nodes=nodes.map(n=>n.id===view.row.id?{...n,traitFieldId:f.id}:n);continue;}if(view?.ambiguous)continue;
    const value=initialized(next,n,f,now);if(!own||value!==''){const b=ensureBlock(nodes,id),fid=stableId(id,'field',f.id);if(!nodes.some(x=>x.id===fid))nodes.push({...generated(fid,{parentId:b.id,position:nodes.filter(x=>x.parentId===b.id).length,text:f.name+': '+value}),traitFieldId:f.id});}
   }
   if(own)for(const template of effective.templates)addTemplate(next,n,template.id,template.nodes,nodes);
   receipts[receipt]=true;changed=true;
  }
  if(changed){const before=new Set(next.tables.bullets.map(n=>n.id));for(const row of nodes)if(!before.has(row.id)){addedCount++;addedBytes+=new TextEncoder().encode(JSON.stringify(row)).length;}if(addedCount>2000||addedBytes>256*1024)throw Error('This structure is too large for one safe change. Use a smaller template or select fewer notes.');nodes=nodes.map(x=>x.id===id?{...x,supertagApplied:JSON.stringify(receipts)}:x);next=withSuperRows(next,nodes);}
 }
 return next;
}
/** Structural edits/imports: tag new children and apply complete tags; typing handles blur separately. */
/** @returns {any} */
export function applyNewSupertags(doc,before){
 if(!superStore(doc))return doc;const old=snapshotIndex(before),nodes=doc.tables.bullets;let next=doc,ids=[];
 for(const n of nodes){if(isPageBody(n)||n.mirrorSourceId||old.byId.get(n.id)===n)continue;const prev=old.byId.get(n.id);
  if(!prev&&n.parentId&&!block(n)&&!n.traitFieldId&&!n.supertagSeed){const p=snapshotIndex(next.tables.bullets).byId.get(n.parentId);const child=nodeSupertags(next,p).map(t=>effectiveSuper(next,t.id).defaultChild).find(Boolean),t=superRegistry(next).byId.get(child);if(t&&!tagsInText(n.text).some(x=>x.key===t.key)){next={...next,tables:{...next.tables,bullets:next.tables.bullets.map(x=>x.id===n.id?{...x,text:(x.text+' #'+t.key).trim()}:x)}};}}
  const current=snapshotIndex(next.tables.bullets).byId.get(n.id);
  const finishedTag=(!prev||/\s$/.test(n.text))&&nodeSupertags(next,current).length;
  const enteredShelf=!prev||prev.parentId!==n.parentId||!prev.text.trim();
  if(finishedTag||(enteredShelf&&childTraitTags(next,current).length))ids.push(n.id);
 }
 return applySupertags(next,ids);
}
export function superMembers(doc,tagId,exact=false){const reg=superRegistry(doc),tag=reg.byId.get(tagId),store=superStore(doc);if(!tag||!store)return [];
 let stores=memberCache.get(doc.tables.bullets);if(!stores){stores=new WeakMap();memberCache.set(doc.tables.bullets,stores);}let cached=stores.get(store);
 if(!cached){
  cached=new Map();
  const index=(key,n)=>{if(!cached.has(key))cached.set(key,[]);cached.get(key).push(n);};
  for(const n of doc.tables.bullets){
   for(const t of nodeSupertags(doc,n))index('exact:'+t.id,n);
   for(const t of childTraitTags(doc,n))index('children:'+t.id,n);
  }
  stores.set(store,cached);
 }
 if(exact)return cached.get('exact:'+tagId)||[];if(cached.has(tagId))return cached.get(tagId);
 const members=new Map();
 for(const t of reg.tags)if(t.id===tagId||effectiveSuper(doc,t.id).ancestors.has(tagId)){
  for(const prefix of ['exact:','children:'])for(const n of cached.get(prefix+t.id)||[])members.set(n.id,n);
 }
 const result=[...members.values()].sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));cached.set(tagId,result);return result;
}
/** @returns {any} */
export function renameSupertags(doc,from,to){let next=doc;for(const t of superRegistry(doc).tags)if(t.key===from||t.key.startsWith(from+'/'))next=saveSupertag(next,t.id,to===null?{archived:true}:{key:tagKey(to)+t.key.slice(from.length)});return next;}
/** @returns {any} */
export function superFromNote(doc,id,key,make=uid){
 const reg=superRegistry(doc),n=snapshotIndex(doc.tables.bullets).byId.get(id);if(!n)throw Error('This note was removed.');let next=doc;const idx=snapshotIndex(doc.tables.bullets),fields=[];
 for(const b of (idx.children.get(n.mirrorSourceId||id)||[]).filter(block))for(const r of idx.children.get(b.id)||[]){const row=superRow(r);if(!row)continue;const matches=reg.fields.filter(f=>keyOf(f.name)===keyOf(row.name));const field=matches.length===1?matches[0]:{id:stableId('example-field-v1',tagKey(key),keyOf(row.name)),name:row.name,type:'text'};if(!reg.fieldById.has(field.id))next=saveSuperField(next,field.id,field,make);fields.push({id:field.id});}
 const owner=n.mirrorSourceId||id,branch=[],pending=[...(idx.children.get(owner)||[])].reverse();
 while(pending.length){const child=pending.pop();if(block(child))continue;if(child.mirrorSourceId||doc.tables.media.some(m=>m.bulletId===child.id))throw Error('Use a text-only note as a supertag template. Images and mirrors stay in the original note.');branch.push(child);if(branch.length>300)throw Error('Use up to 300 template bullets.');pending.push(...[...(idx.children.get(child.id)||[])].reverse());}
 const keys=new Map(branch.map((x,i)=>[x.id,'note-'+i])),template=branch.map(x=>({key:keys.get(x.id),parent:x.parentId===owner?null:keys.get(x.parentId),text:x.text.replace(/\[\[([^|]+)\|([^\]]+)\]\]/g,(raw,label,target)=>keys.has(target)?`[[${label}|@template/${keys.get(target)}]]`:raw),formatting:x.formatting||'',...Object.fromEntries(['kind','listType','blockStyle','taskState','codeLanguage'].filter(k=>x[k]!==undefined).map(k=>[k,x[k]]))}));
 const tid=newSupertagId(key,next);return {id:tid,doc:saveSupertag(next,tid,{key:tagKey(key),fields,parents:[],template,actions:[],archived:false},make)};
}
/** @returns {any} */
export function runSuperAction(doc,ids,tagId,actionId){
 if(ids.length>500)throw Error('Choose up to 500 notes per bulk action.');
 const a=effectiveSuper(doc,tagId).actions.find(a=>a.id===actionId);if(!a)throw Error('This action is no longer available.');if(a.type==='open')return {doc,open:superFields(doc,ids[0]).find(f=>f.id===a.field)?.value.match(/\|([^\]]+)\]\]/)?.[1]||null};
 let next=doc;for(const id of [...new Set(ids)]){const n=snapshotIndex(next.tables.bullets).byId.get(id);if(!n||n.mirrorSourceId)continue;
 if(a.type==='set')next=setSuperValue(next,id,a.field,String(a.value||''));
 if(a.type==='tag'){const t=superRegistry(next).byId.get(a.tag);if(t&&!tagsInText(n.text).some(x=>x.key===t.key))next={...next,tables:{...next.tables,bullets:next.tables.bullets.map(x=>x.id===id?{...x,text:x.text+' #'+t.key}:x)}};next=applySupertags(next,[id]);}
 if(a.type==='template'){const nodes=next.tables.bullets.slice();addTemplate(next,n,tagId+':action:'+a.id,a.nodes||[],nodes);next=withSuperRows(next,nodes);}}
 const old=snapshotIndex(doc.tables.bullets).byId;let bytes=0,count=0;for(const n of next.tables.bullets)if(old.get(n.id)!==n){bytes+=new TextEncoder().encode(JSON.stringify(n)).length;count++;}if(bytes>256*1024||count>2000)throw Error('This action is too large for one safe change. Select fewer notes.');
 return {doc:next,open:null};
}
export const SUPER_STARTERS={
 movie:{label:'Movie',fields:[['Director','text'],['Year','number'],['Rating','number'],['Cover','url'],['Status','select',['Watchlist','Watching','Watched'],'Watchlist']]},
 book:{label:'Book',fields:[['Author','text'],['Status','select',['To read','Reading','Finished'],'To read'],['Rating','number'],['Cover','url']]},
 project:{label:'Project',fields:[['Status','select',['Planned','Active','Complete'],'Planned'],['Due','date'],['Owner','note']]},
 person:{label:'Person',fields:[['Email','text'],['Company','text'],['Birthday','date']]},
 meeting:{label:'Meeting',fields:[['Date','date'],['Participants','notes'],['Project','note']],template:[{key:'agenda',text:'Agenda'},{key:'notes',text:'Notes'},{key:'actions',text:'Next actions'}]},
};
/** Merge portable definitions without replacing destination definitions or tag identities. */
export function importSuperDefinitions(doc,store,nodes){
 if(!store)return {doc,nodes};let next=doc;const incoming=superRegistry({web:{supertags:store}}),keyMap=new Map();
 for(const f of incoming.fields){if(!superRegistry(next).fieldById.has(f.id))next=saveSuperField(next,f.id,{name:f.name,type:f.type,options:f.options||[],target:f.target||''});}
 // Install shells first so inheritance and reference targets can resolve in any order.
 for(const t of incoming.tags){const reg=superRegistry(next);if(reg.byId.has(t.id))continue;let key=t.key,other=reg.byKey.get(key),i=1;while(other&&other.id!==t.id){key=t.key+'-imported-'+i++;other=reg.byKey.get(key);}if(key!==t.key)keyMap.set(t.key,key);next=saveSupertag(next,t.id,{key,fields:[],parents:[],template:[],actions:[]});}
 for(const t of incoming.tags){if(superRegistry(doc).byId.has(t.id))continue;next=saveSupertag(next,t.id,{fields:t.fields.filter(f=>superRegistry(next).fieldById.has(f.id)),parents:t.parents.filter(id=>superRegistry(next).byId.has(id)),template:t.template,actions:t.actions,description:t.description||'',defaultChild:t.defaultChild||''});}
 if(keyMap.size)nodes=nodes.map(n=>{const changes=tagsInText(n.text).filter(t=>keyMap.has(t.key));if(!changes.length)return n;let text=n.text;for(const t of [...changes].reverse())text=text.slice(0,t.start)+'#'+keyMap.get(t.key)+text.slice(t.end);return {...n,text};});
 return {doc:next,nodes};
}
/** @returns {any} */
export function installSuperStarter(doc,key,make=uid){const s=SUPER_STARTERS[key];if(!s)throw Error('Unknown starter');const existing=superRegistry(doc).byKey.get(key);if(existing)return {doc,id:existing.id};let next=doc;const fields=[];
 for(const [name,type,options,def]of s.fields){let f=superRegistry(next).fields.find(f=>f.name===name&&f.type===type&&JSON.stringify(f.options||[])===JSON.stringify(options||[]));if(!f){f={id:stableId('starter-field-v1',name,type,options||[]),name,type,options:options||[],archived:false};next=saveSuperField(next,f.id,f,make);}fields.push({id:f.id,...(def?{default:def}:{})});}
 const id=newSupertagId(key,next);return {id,doc:saveSupertag(next,id,{key,fields,parents:[],template:s.template||[],actions:[],archived:false},make)};
}
