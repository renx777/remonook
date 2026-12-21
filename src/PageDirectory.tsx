import {useMemo, useState} from 'react';
import {Icon} from './icons';
import {EmojiText} from './AnimatedEmoji';
import {pageDirectory} from './pages.mjs';
import {snapshotIndex} from './outline-snapshot.mjs';
import type {Workspace} from './data-store';

export function PageDirectory({doc, open, create, disabled}:{
  doc:Workspace; open:(id:string)=>void; create:()=>void; disabled:boolean;
}) {
  const [query,setQuery] = useState('');
  const [alphabetical,setAlphabetical] = useState(false);
  const [onlyStars,setOnlyStars] = useState(false);
  const pages = useMemo(()=>pageDirectory(doc.tables.bullets,snapshotIndex(doc.tables.bullets),doc.web.noteTimes),
    [doc.tables.bullets,doc.web.noteTimes]);
  const stars = new Set(doc.web.starredNodes || []);
  const term = query.trim().toLocaleLowerCase();
  const results = pages.filter(row=>(!onlyStars || stars.has(row.id)) &&
    (!term || [row.title,row.path,row.body].some(text=>text.toLocaleLowerCase().includes(term))));
  if (alphabetical) results.sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
  const preview = (text:string) => {
    const at = term ? text.toLocaleLowerCase().indexOf(term) : 0;
    const start = Math.max(0,at-20);
    const snippet = text.slice(start,start+140).replace(/^#{1,6}\s+/gm,'').replace(/\s+/g,' ').trim();
    return snippet && (start?'…':'')+snippet;
  };
  const [limit,setLimit] = useState(60);
  return <div className="page-directory">
    <div className="page-directory-tools">
      <input data-autofocus type="search" aria-label="Search pages" placeholder="Search pages" value={query}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&results.length){e.preventDefault();open(results[0].id);}}}
        onChange={e=>{setQuery(e.target.value);setLimit(60);}}/>
      <button aria-label="Starred pages only" title="Starred pages only" aria-pressed={onlyStars} onClick={()=>setOnlyStars(!onlyStars)}><Icon name="star" size={16}/></button>
      <button className="primary" disabled={disabled} title="Create a page at the top of Notes" onClick={create}>+ New page</button>
    </div>
    <div className="page-directory-order">
      <span role="status">{results.length} {results.length===1?'page':'pages'}</span>
      <select aria-label="Sort pages" value={alphabetical?'name':'recent'} onChange={e=>setAlphabetical(e.target.value==='name')}>
        <option value="recent">Recently edited</option><option value="name">Title A–Z</option>
      </select>
    </div>
    <div className="page-directory-list">
      {!results.length && <p role="status">{!pages.length?'Create a page here or inside any note. It will stay in Notes and appear here.':'No matching pages. Try another search or clear the star filter.'}</p>}
      {results.slice(0,limit).map(row=><button key={row.id} onClick={()=>open(row.id)}>
        <Icon name="page" size={18}/>
        <span><strong><EmojiText text={row.title}/></strong>{row.body.trim()&&<small>{preview(row.body)}</small>}<small className="page-parent"><EmojiText text={row.path}/></small></span>
        {stars.has(row.id)&&<Icon name="star" size={14}/>}
      </button>)}
      {results.length>limit && <button onClick={()=>setLimit(limit+60)}>Show more pages</button>}
    </div>
  </div>;
}
