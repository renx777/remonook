// Phone bottom navigation: four main views and More, which opens the rest in a sheet. When a view
// from More is open, More shows its name, so where you are is always visible.
import React, { useState } from 'react';
import { useFeatures, visibleShortcut } from './FeatureSettings';
import { Icon } from './icons';
import { useBackClose } from './back-stack';

const MAIN: [string, string, string][] = [['dashboard', 'Dashboard', 'dashboard'], ['notes', 'Notes', 'notes'], ['calendar', 'Calendar', 'calendar'], ['study', 'Study Desk', 'study']];
const MORE: [string, string, string][] = [['habits','Habits','sprout'], ['pinboard','Pinboard','pin'], ['tasks', 'Tasks', 'tasks'], ['inbox', 'Inbox', 'inbox'], ['bookshelf', 'Bookshelf', 'bookshelf'], ['bookmarks', 'Bookmarks', 'bookmarks'], ['mindmap', 'Mindmaps', 'mindmap']];

export function MobileNav({ tab, onTab, onPages, canvas=false, feeds=false }: { onPages?:()=>void; feeds?:boolean; canvas?:boolean; tab: string; onTab: (id: string) => void }) {
  const [more, setMore] = useState(false);
  const visible = visibleShortcut(useFeatures());
  const items = [...MORE, ...(onPages ? [['pages','Pages','page']] : []), ...(feeds ? [["feeds","Feeds","feeds"]] : []), ...(canvas ? [["canvas","Canvas","canvas"]] : [])].filter(visible);
  const expanded = more && items.length > 0;
  useBackClose(expanded, () => setMore(false));
  const inMore = items.find(([id]) => id === tab);
  const go = (id: string) => { setMore(false); if(id==='pages')onPages?.(); else onTab(id); };
  return <>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {MAIN.filter(visible).map(([id, label, icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined} className={tab === id ? 'nav-active' : ''} onClick={() => go(id)}><Icon name={icon} />{label}</button>)}
      {items.length > 0 && <button aria-haspopup="menu" aria-expanded={expanded} aria-current={inMore ? 'page' : undefined} className={inMore ? 'nav-active' : ''} onClick={() => setMore(v => !v)}>
        <Icon name={inMore ? inMore[2] : 'more'} />{inMore ? inMore[1] : 'More'}
      </button>}
    </nav>
    {expanded && <div className="mobile-more" onClick={e => { if (e.target === e.currentTarget) setMore(false); }}>
      <div className="mobile-more-sheet" role="menu" aria-label="More views">
        {items.map(([id, label, icon]) => <button key={id} role="menuitem" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={icon} size={20} /><span>{label}</span></button>)}
      </div>
    </div>}
  </>;
}
