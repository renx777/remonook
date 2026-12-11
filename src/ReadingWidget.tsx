import type {Workspace} from './data';
import {booksIn,readingBook,readingPosition} from './reading.mjs';
import {BookCover} from './BookCover';
import {readerLocation} from './reader-location';
import {visits} from './dashboard-history';
import './bookshelf.css';

export function ReadingWidget({doc,uid,hash,today,disabled,onSelect,onRead,onLibrary}:{doc:Workspace;uid:string;hash:string;today:string;disabled:boolean;onSelect:(hash:string)=>void;onRead:(hash:string)=>void;onLibrary:()=>void}){
 const books=booksIn(doc);
 const recent=visits().find(v=>v.kind==='book'&&books.some(b=>b.hash===v.id));
 const book=readingBook(doc,hash)||readingBook(doc,recent?.id)||books[0];
 if(!book)return <div className="dk-empty">Add a PDF or EPUB to continue reading here.
   <button className="dash-widget-footer-link" onClick={onLibrary}>Open book library →</button></div>;
 const position=readingPosition(doc,book),finished=book.totalUnits&&position>=book.totalUnits;
 const unit=readerLocation(uid,book.hash)??position;
 const count=Object.values(doc.web.readingProgress?.[book.hash]?.units||{}).filter(day=>day===today).length;
 const highlight=Object.values(doc.web.readingHighlights||{}).reverse().find((h:any)=>!h.deleted&&h.bookHash===book.hash&&h.quote) as any;
 return <div className="dk-book">
  <BookCover key={book.hash} uid={uid} book={book}/>
  <div>
   <select aria-label="Reading book" value={book.hash} disabled={disabled} onChange={e=>onSelect(e.target.value)}>
    {books.map(b=><option key={b.id} value={b.hash}>{b.title||b.name}</option>)}
   </select>
   <small>{finished?'Finished':(book.format==='pdf'?'Page ':'Passage ')+(unit+1)+(book.totalUnits?' of '+book.totalUnits:'')}{count?' · '+count+' read today':''}</small>
   {!!book.totalUnits&&<progress aria-label="Book reading progress" value={Math.min(position,book.totalUnits)} max={book.totalUnits}/>}
   {highlight&&<q>{highlight.quote}</q>}
   <button className="dash-widget-footer-link" disabled={disabled} onClick={()=>onRead(book.hash)}>{finished?'Revisit book':'Continue reading'} →</button>
  </div>
 </div>;
}
