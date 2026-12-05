// AI fill for Traits: suggests values for empty Trait columns of a collection's items, 10 items per
// request. Shared by the Worker (/ai/traits prompt and checks), Gemini on the device (same prompt and
// checks) and the app (fields, plan). Nothing is written until the person reviews the plan; it is then
// applied with applyMoviePlans (one change, refused if a note changed meanwhile).
import {noteTraits,noteTrait,collectionTraitKeys,TRAIT_RECIPES,isTraitsBlock} from './traits-block.mjs';
import {superFields} from './supertags.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import {FILL_LIMITS,fillable} from './trait-fill-contract.mjs';
export * from './trait-fill-contract.mjs';

const TYPES=['text','number','date','checkbox','select','multiselect'];
const plain=s=>String(s||'').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();

/**
 * The fields AI fill may suggest for these members: the shown columns, the recipe's fields and the most
 * used traits, minus personal and invented ones. Supertag fields give a type and options; otherwise the
 * type is inferred from existing values (numbers, dates) and defaults to text.
 */
/** @param {any} doc @param {string[]} memberIds @param {{fields?:string[]|null,recipe?:string}} [view] */
export function fillableFields(doc,memberIds,{fields:shown=null,recipe=''}={},idx=snapshotIndex(doc.tables.bullets)){
 const used=collectionTraitKeys(doc,memberIds,idx),names=[];const seen=new Set();
 for(const n of [...(shown||[]),...(TRAIT_RECIPES[recipe]||[]),...used]){const k=n.toLocaleLowerCase();if(!seen.has(k)&&fillable(n)){seen.add(k);names.push(n);}}
 return names.slice(0,FILL_LIMITS.fields).map(name=>{
  for(const id of memberIds.slice(0,30)){const f=superFields(doc,id).find(f=>f.name.toLocaleLowerCase()===name.toLocaleLowerCase());if(f&&TYPES.includes(f.type))return {name,type:f.type,...(f.type.includes('select')?{options:(f.options||[]).slice(0,60)}:{})};if(f&&f.type==='url')return null;}
  const values=memberIds.map(id=>noteTrait(doc,id,name,idx)).filter(v=>v&&String(v).trim());
  const all=re=>values.length>=2&&values.every(v=>re.test(String(v).trim()));
  return {name,type:all(/^[-+]?\d+(\.\d+)?$/)?'number':all(/^\d{4}-\d{2}-\d{2}$/)?'date':'text'};
 }).filter(Boolean);
}
/** The context sent for one item: its title, filled traits and a little of its own notes. */
export function fillItem(doc,id,idx=snapshotIndex(doc.tables.bullets)){
 const n=idx.byId.get(id);if(!n)return null;
 const known={};for(const t of noteTraits(doc,id,idx))if(!t.duplicate&&String(t.value).trim()&&fillable(t.key))known[t.key]=plain(t.value).slice(0,120);
 let notes='';for(const c of idx.children.get(id)||[]){if(isTraitsBlock(c))continue;const t=plain(c.text);if(t)notes+=(notes?' · ':'')+t;if(notes.length>FILL_LIMITS.context)break;}
 return {id,title:plain(n.text).slice(0,200),known,notes:notes.slice(0,FILL_LIMITS.context)};
}
/** Items with at least one empty chosen field (or all, to replace), up to the run limit. */
export function fillCandidates(doc,memberIds,fields,overwrite=false,idx=snapshotIndex(doc.tables.bullets)){
 return memberIds.filter(id=>{const n=idx.byId.get(id);return n&&plain(n.text)&&(overwrite||fields.some(f=>!String(noteTrait(doc,id,f.name,idx)??'').trim()));}).slice(0,FILL_LIMITS.run);
}
/** Plans in applyMoviePlans' shape: fill-missing by default; identical values are skipped. */
export function planFill(doc,results,overwrite=false,idx=snapshotIndex(doc.tables.bullets)){
 const plans=[];
 for(const [id,values] of Object.entries(results)){
  const n=idx.byId.get(id);if(!n)continue;const changes=[];
  for(const [key,after] of Object.entries(values)){if(!fillable(key))continue;const before=noteTrait(doc,id,key,idx)??'';if(before===after||(String(before).trim()&&!overwrite))continue;changes.push({key,before,after});}
  if(changes.length)plans.push({id,text:n.text,title:plain(n.text),changes});
 }
 return plans;
}
