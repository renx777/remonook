import {useEffect,useState} from 'react';
import type {User} from 'firebase/auth';
import type {Workspace} from './data';
import {booksIn,readingBook,readingPosition} from './reading.mjs';
import {dailyReadState} from './daily-reading.mjs';
import {BookCover} from './BookCover';
import {readerLocation} from './reader-location';
import {visits} from './dashboard-history';
import {loadReadingFile} from './book-client';
import './bookshelf.css';

export type ReadingWidgetSettings={
 bookHash?:string;
 onePagePerDay?:boolean;
 autoSkipFrontMatter?:boolean;
 startUnits?:Record<string,number>;
 startLabels?:Record<string,string>;
};

export function ReadingWidget({
 doc,uid,user,settings,today,disabled,onSelect,onUpdateSettings,onRead,onLibrary,
}:{
 doc:Workspace;
 uid:string;
 user:Pick<User,'getIdToken'|'uid'>|null;
 settings:ReadingWidgetSettings;
 today:string;
 disabled:boolean;
 onSelect:(hash:string)=>void;
 onUpdateSettings:(patch:Partial<ReadingWidgetSettings>)=>void;
 onRead:(hash:string,unit?:number,id?:string,options?:{dailyOnly?:boolean})=>void;
 onLibrary:()=>void;
}){
 const books=booksIn(doc);
 const recent=visits().find(v=>v.kind==='book'&&books.some(b=>b.hash===v.id));
 const book=readingBook(doc,settings.bookHash||'')||readingBook(doc,recent?.id)||books[0];
 const onePage=!!settings.onePagePerDay;
 const autoSkip=settings.autoSkipFrontMatter!==false;
 const savedStart=book?settings.startUnits?.[book.hash]:undefined;
 const savedLabel=book?settings.startLabels?.[book.hash]:undefined;
 const [detecting,setDetecting]=useState(false);
 const [editingStart,setEditingStart]=useState(false);
 const [startInput,setStartInput]=useState('');

 useEffect(()=>{
  setEditingStart(false);
  if(!book||!onePage||!autoSkip||book.format!=='pdf'||savedStart!==undefined||disabled)return;
  let alive=true;const controller=new AbortController();let task:any=null;
  setDetecting(true);
  const run=async()=>{
   try{
    const result=await loadReadingFile(user as User|null,book,controller.signal);
    if(!alive)return;
    const {openPdf}=await import('./pdf-runtime');
    if(!alive)return;
    task=await openPdf(new Uint8Array(await result.blob.arrayBuffer()));
    const loaded=await task.promise;
    if(!alive){await task?.destroy?.();task=null;return;}
    const {detectPdfMainStart}=await import('./pdf-navigation');
    const found=await detectPdfMainStart(loaded,controller.signal);
    await task?.destroy?.();task=null;
    if(!alive)return;
    const nextUnits={...(settings.startUnits||{}),[book.hash]:found.unit};
    const nextLabels={...(settings.startLabels||{}),[book.hash]:found.label.slice(0,80)};
    if(Object.keys(nextUnits).length<=100){
     onUpdateSettings({startUnits:nextUnits,startLabels:nextLabels});
    }
   }catch{
    // If the file is not yet cached on this device or unreadable, keep page 1 silently.
   }finally{
    if(alive)setDetecting(false);
   }
  };
  void run();
  return()=>{alive=false;controller.abort();void task?.destroy?.();};
 },[book?.hash,onePage,autoSkip,savedStart,disabled]);

 if(!book)return <div className="dk-empty">Add a PDF or EPUB to continue reading here.
  <button className="dash-widget-footer-link" onClick={onLibrary}>Open book library →</button></div>;

 const baseStart=savedStart??0;
 const daily=dailyReadState(doc,book,today,baseStart);
 const position=readingPosition(doc,book);
 const finished=onePage?daily.finished:!!(book.totalUnits&&position>=book.totalUnits);
 const unit=onePage?daily.dailyUnit:(readerLocation(uid,book.hash)??position);
 const count=Object.values(doc.web.readingProgress?.[book.hash]?.units||{}).filter(day=>day===today).length;
 const highlight=Object.values(doc.web.readingHighlights||{}).reverse().find((h:any)=>!h.deleted&&h.bookHash===book.hash&&h.quote) as any;
 const unitName=book.format==='pdf'?'Page ':'Passage ';

 const saveStart=(event:React.FormEvent)=>{
  event.preventDefault();
  const parsed=Number(startInput);
  if(!Number.isInteger(parsed)||parsed<1||(book.totalUnits&&parsed>book.totalUnits))return;
  const nextUnits={...(settings.startUnits||{}),[book.hash]:parsed-1};
  const nextLabels={...(settings.startLabels||{}),[book.hash]:'Custom start'};
  if(Object.keys(nextUnits).length<=100){
   onUpdateSettings({startUnits:nextUnits,startLabels:nextLabels});
  }
  setEditingStart(false);
 };

 return <div className={'dk-book'+(onePage?' is-daily-mode':'')}>
  <BookCover key={book.hash} uid={uid} book={book}/>
  <div>
   <select aria-label="Reading book" value={book.hash} disabled={disabled} onChange={e=>onSelect(e.target.value)}>
    {books.map(b=><option key={b.id} value={b.hash}>{b.title||b.name}</option>)}
   </select>
   {onePage?(
    <>
     <small className="reading-daily-status">
      {finished?'Finished':daily.doneToday
       ?<>Done today · {daily.nextUnit!==null?`${unitName}${daily.nextUnit+1} tomorrow`:'Final page read'}</>
       :<>Today · {unitName}{daily.dailyUnit+1}{book.totalUnits?` of ${book.totalUnits}`:''}</>}
     </small>
     {book.format==='pdf'&&(
      <div className="reading-start-row">
       {editingStart?(
        <form className="reading-start-form" onSubmit={saveStart}>
         <label>Start p.
          <input aria-label="Start page" type="number" min={1} max={book.totalUnits||9999} value={startInput} onChange={e=>setStartInput(e.target.value)} autoFocus/>
         </label>
         <button type="submit" disabled={disabled}>Save</button>
         <button type="button" onClick={()=>setEditingStart(false)}>Cancel</button>
        </form>
       ):(
        <small className="reading-start-hint">
         {detecting?'Skipping intro & contents…':<>Starts p. {daily.base+1}{savedLabel&&savedLabel!=='Page 1'?` (${savedLabel})`:''}</>}
         {!detecting&&!disabled&&<button type="button" className="reading-start-change" onClick={()=>{setStartInput(String(daily.base+1));setEditingStart(true);}}>Change</button>}
        </small>
       )}
      </div>
     )}
     {!!daily.totalReadable&&<progress aria-label="Book reading progress" value={daily.progressValue} max={daily.totalReadable}/>}
    </>
   ):(
    <>
     <small>{finished?'Finished':unitName+(unit+1)+(book.totalUnits?' of '+book.totalUnits:'')}{count?' · '+count+' read today':''}</small>
     {!!book.totalUnits&&<progress aria-label="Book reading progress" value={Math.min(position,book.totalUnits)} max={book.totalUnits}/>}
    </>
   )}
   {highlight&&<q>{highlight.quote}</q>}
   <button className="dash-widget-footer-link" disabled={disabled} onClick={()=>onePage?onRead(book.hash,daily.dailyUnit,undefined,{dailyOnly:true}):onRead(book.hash)}>
    {onePage?(finished?'Revisit last page':daily.doneToday?'Review today’s page':'Read today’s page'):(finished?'Revisit book':'Continue reading')} →
   </button>
  </div>
 </div>;
}
