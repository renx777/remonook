import {useMemo, useState} from 'react';
import {Icon} from './icons';
import {pageDirectory} from './pages.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import type {Workspace} from './data-store';

export function PageDirectory({doc, open, create, disabled}:{
  doc:Workspace; open:(id:string)=>void; create:()=>void; disabled:boolean;
}) {
  const [query,setQuery] = useState('');
  const [onlyStars,setOnlyStars] = useState(false);
  const pages = useMemo(()=>pageDirectory(doc.tables.bullets,snapshotIndex(doc.tables.bullets),doc.web.noteTimes),
    [doc.tables.bullets,doc.web.noteTimes]);
  const stars = new Set(doc.web.starredNodes || []);
  const term = query.trim().toLocaleLowerCase();
  const results = pages.filter(row=>(!onlyStars || stars.has(row.id)) &&
    (!term || [row.title,row.path,row.body].some(text=>text.toLocaleLowerCase().includes(term))));
  const [limit,setLimit] = useState(60);
  return <div className="page-directory">
    <div className="page-directory-tools">
      <input data-autofocus type="search" aria-label="Search pages" placeholder="Search titles, notes and text" value={query}
        onChange={e=>{setQuery(e.target.value);setLimit(60);}}/>
      <button aria-label="Starred pages only" title="Starred pages only" aria-pressed={onlyStars} onClick={()=>setOnlyStars(!onlyStars)}><Icon name="star" size={16}/></button>
      <button className="primary" disabled={disabled} title="Create a page at the top of Notes" onClick={create}>+ New page</button>
    </div>
    <div className="page-directory-list">
      {!results.length && <p role="status">{!pages.length?'Create a page here or inside any note. It will stay in Notes and appear here.':'No matching pages. Try another search or clear the star filter.'}</p>}
      {results.slice(0,limit).map(row=><button key={row.id} onClick={()=>open(row.id)}>
        <Icon name="page" size={18}/>
        <span><strong>{row.title}</strong><small>{row.path}</small></span>
        {stars.has(row.id)&&<Icon name="star" size={14}/>}
      </button>)}
      {results.length>limit && <button onClick={()=>setLimit(limit+60)}>Show more pages</button>}
    </div>
  </div>;
}
