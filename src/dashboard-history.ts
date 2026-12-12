import {accountLocalKey} from './data-store';

export type Place='note'|'book'|'bookmark'|'canvas'|'mindmap'|'study';
export type Visit={kind:Place;id:string;at:number};
const key=()=>accountLocalKey('dashboard-visits-v1');
export function visits():Visit[]{
 try{
  const list=JSON.parse(window.localStorage.getItem(key())||'[]');
  return list.filter((v:Visit)=>v&&typeof v.id==='string'&&Number.isFinite(v.at)&&
   ['note','book','bookmark','canvas','mindmap','study'].includes(v.kind)).slice(0,24);
 }catch{return []}
}
export function remember(kind:Place,id?:string|null){
 if(!id)return;
 try{
  const previous=visits().filter(v=>v.kind!==kind||v.id!==id);
  window.localStorage.setItem(key(),JSON.stringify([{kind,id,at:Date.now()},...previous.slice(0,23)]));
 }catch{/* Browsing still works without storage. */}
}
export function clearVisits(){
 try{window.localStorage.removeItem(key())}catch{}
}
