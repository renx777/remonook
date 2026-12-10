// Calendar preferences kept on this device (per account): the week start used by every grid, and the
// last Calendar view (Day, Month or Stats). Nothing here is synced or stored in notes.
import {useEffect,useState} from 'react';
import {accountLocalKey} from './data';

export type CalendarMode='day'|'week'|'month'|'stats';
const WEEK='calendar-week-start',VIEW='calendar-view',EVENT='remo-calendar-prefs';
// Kept in memory too, so switching still works when storage is blocked (private windows, previews).
const memory=new Map<string,string>();
const read=(key:string)=>{const k=accountLocalKey(key);try{const v=localStorage.getItem(k);if(v!==null)return v;}catch{}return memory.get(k)??null;};
const write=(key:string,value:string)=>{const k=accountLocalKey(key);memory.set(k,value);try{localStorage.setItem(k,value);}catch{}window.dispatchEvent(new Event(EVENT));};
/** 1 = Monday (default), 0 = Sunday. */
export const weekStart=():0|1=>read(WEEK)==='0'?0:1;
export const setWeekStart=(value:0|1)=>write(WEEK,String(value));
export const calendarMode=():CalendarMode=>{const v=read(VIEW);return v==='week'||v==='month'||v==='stats'?v:'day';};
export const setCalendarMode=(value:CalendarMode)=>write(VIEW,value);
export function useCalendarPrefs(){
 const [state,setState]=useState(()=>({weekStart:weekStart(),mode:calendarMode()}));
 useEffect(()=>{const sync=()=>setState({weekStart:weekStart(),mode:calendarMode()});window.addEventListener(EVENT,sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener(EVENT,sync);window.removeEventListener('storage',sync);};},[]);
 return state;
}
