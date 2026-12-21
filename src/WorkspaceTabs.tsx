// Tabs across the top of Notes (docs/TABS.md). Each tab keeps its own panes; only the tab in
// front is mounted, so a page is never edited from two tabs at once.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {tinykeys} from 'tinykeys';
import {Icon} from './icons';
import {UndoToast, type Toast} from './UndoToast';
import {shortcutAllowed} from './workspace-shortcuts';
import type {WorkspaceTab} from './WorkspacePanes';
import {EmojiText, useEmojiLibrary} from './AnimatedEmoji';
import {emojiPlainText} from './emoji-kind.mjs';
import './workspace-tabs.css';

export type TabLabel = {title: string; icon: string; detail: string};
export type TabsApi = {
  list: WorkspaceTab[]; active: string; canReopen: boolean;
  open: (scope: string | null, background?: boolean) => void; select: (id: string) => void; close: (id: string) => void;
  closeOthers: () => void; reopen: () => void; togglePin: (id: string) => void; move: (id: string, index: number) => void;
  step: (delta: number) => void; pick: (n: number) => void;
};

const mac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * `beforeSwitch` saves pending edits and returns false when saving failed, so the tab in front
 * stays mounted until its edits are safe. `onNewTab` runs after a new tab opens (Jump to opens).
 */
export function WorkspaceTabs({tabs, label, visible, beforeSwitch, onShowNotes, onNewTab, notice}: {
  tabs: TabsApi; label: (tab: WorkspaceTab) => TabLabel; visible: boolean;
  beforeSwitch: () => Promise<boolean>; onShowNotes: () => void; onNewTab: () => void; notice?: Toast;
}) {
  const [toast, setToast] = useState<Toast>(null);
  const [menu, setMenu] = useState<{id: string; x: number; y: number} | null>(null);
  const [finder, setFinder] = useState(false);
  const [query, setQuery] = useState('');
  const [drag, setDrag] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const {emojis} = useEmojiLibrary();
  // Titles keep their emoji tokens for display; labels, tooltips, toasts and search use plain text.
  const plain = (tab: WorkspaceTab) => { const l = label(tab); return {...l, text: emojiPlainText(l.title, emojis), detail: emojiPlainText(l.detail, emojis)}; };
  const api = useRef({tabs, label: plain, beforeSwitch, onShowNotes, onNewTab, visible});
  api.current = {tabs, label: plain, beforeSwitch, onShowNotes, onNewTab, visible};
  const say = (text: string, undo = false) => setToast({id: Date.now(), text, undo});
  useEffect(() => { if (notice) setToast(notice); }, [notice?.id]);

  // Every switch saves first; a failed save keeps the current tab in front.
  const go = async (change: () => void) => { if (await api.current.beforeSwitch()) change(); };
  const closeTab = (id: string) => {
    const tab = api.current.tabs.list.find(t => t.id === id);
    if (!tab || tab.pinned) { if (tab) say('Unpin this tab to close it'); return; }
    void go(() => { api.current.tabs.close(id); say(`Closed “${api.current.label(tab).text}”`, true); });
  };
  const newTab = () => void go(() => { api.current.onShowNotes(); api.current.tabs.open(null); api.current.onNewTab(); });
  const reopen = () => { if (!api.current.tabs.canReopen) return; void go(() => { api.current.onShowNotes(); api.current.tabs.reopen(); setToast(null); }); };

  useEffect(() => {
    const run = (action: () => void, notesOnly = true) => (event: KeyboardEvent) => {
      if (!shortcutAllowed(event) || (notesOnly && !api.current.visible)) return;
      event.preventDefault(); action();
    };
    const t = () => api.current.tabs;
    const keys: Record<string, (event: KeyboardEvent) => void> = {};
    const bind = (combo: string, handler: (event: KeyboardEvent) => void) => { keys['Alt+' + combo] = handler; if (mac()) keys['Control+' + combo] = handler; };
    bind('KeyT', run(newTab, false));
    bind('Shift+KeyW', run(() => closeTab(t().active)));
    bind('Shift+KeyT', run(reopen, false));
    bind('Shift+KeyA', run(() => { setQuery(''); setFinder(true); }));
    bind('BracketRight', run(() => void go(() => t().step(1))));
    bind('BracketLeft', run(() => void go(() => t().step(-1))));
    for (let n = 1; n <= 9; n++) bind('Digit' + n, run(() => void go(() => t().pick(n))));
    return tinykeys(window, keys, {ignore: (event: KeyboardEvent) => event.isComposing || event.repeat} as any);
  }, []);

  // Keep the tab in front visible when the strip scrolls sideways.
  useEffect(() => { strip.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({block: 'nearest', inline: 'nearest'}); }, [tabs.active, visible]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e.target as HTMLElement)?.closest?.('.tabs-menu')) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    window.addEventListener('pointerdown', close); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', close); window.removeEventListener('keydown', esc); };
  }, [menu]);

  const focusTab = (id: string) => requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab-id="${id}"]`)?.focus());
  const onKey = (event: React.KeyboardEvent, tab: WorkspaceTab, at: number) => {
    const list = tabs.list;
    const target = event.key === 'ArrowRight' ? list[(at + 1) % list.length] : event.key === 'ArrowLeft' ? list[(at - 1 + list.length) % list.length]
      : event.key === 'Home' ? list[0] : event.key === 'End' ? list.at(-1) : null;
    if (target) { event.preventDefault(); void go(() => { tabs.select(target.id); focusTab(target.id); }); return; }
    if (event.key === 'Delete') { event.preventDefault(); closeTab(tab.id); }
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault(); const r = (event.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({id: tab.id, x: r.left, y: r.bottom});
    }
  };
  const labels = useMemo(() => new Map(tabs.list.map(t => [t.id, plain(t)])), [tabs.list, label, emojis]);
  const found = tabs.list.filter(t => { const l = labels.get(t.id)!; return (l.text + ' ' + l.detail).toLowerCase().includes(query.trim().toLowerCase()); });
  const menuTab = menu && tabs.list.find(t => t.id === menu.id);

  return <>
    {visible && <div className="workspace-tabs" onDragEnd={() => setDrag(null)}>
      <div className="workspace-tabs-list" role="tablist" aria-label="Open tabs" ref={strip}>
        {tabs.list.map((tab, at) => {
          const l = labels.get(tab.id)!, selected = tab.id === tabs.active;
          return <div key={tab.id} className={`workspace-tab${selected ? ' is-active' : ''}${tab.pinned ? ' is-pinned' : ''}${drag === tab.id ? ' is-dragging' : ''}`}
            draggable onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', tab.id); } catch {} setDrag(tab.id); }}
            onDragOver={e => { if (drag) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (drag) tabs.move(drag, at); setDrag(null); }}>
            <button role="tab" type="button" data-tab-id={tab.id} aria-selected={selected} tabIndex={selected ? 0 : -1}
              aria-label={`${l.text}${tab.pinned ? ', pinned' : ''}, tab ${at + 1} of ${tabs.list.length}`} title={`${l.text}\n${l.detail}`}
              onClick={() => void go(() => tabs.select(tab.id))}
              onAuxClick={e => { if (e.button === 1) { e.preventDefault(); closeTab(tab.id); } }}
              onMouseDown={e => { if (e.button === 1) e.preventDefault(); }}
              onContextMenu={e => { e.preventDefault(); setMenu({id: tab.id, x: e.clientX, y: e.clientY}); }}
              onKeyDown={e => onKey(e, tab, at)}>
              <Icon name={l.icon} size={15}/>{!tab.pinned && <span className="workspace-tab-title"><EmojiText text={l.title}/></span>}
              {!tab.pinned && tab.panes.length > 1 && <Icon name="pane" size={13}/>}
            </button>
            {!tab.pinned && <button type="button" className="workspace-tab-close" tabIndex={-1} aria-label={`Close ${l.text}`} title="Close tab · Alt+Shift+W" onClick={() => closeTab(tab.id)}><Icon name="close" size={12}/></button>}
          </div>;
        })}
      </div>
      <button type="button" className="icon-button workspace-tabs-new" aria-label="New tab" title="New tab · Alt+T" onClick={newTab}><Icon name="plus" size={16}/></button>
      <button type="button" className="workspace-tabs-count" aria-haspopup="dialog" aria-expanded={finder} title="Find a tab · Alt+Shift+A" onClick={() => { setQuery(''); setFinder(v => !v); }}>
        {tabs.list.length} {tabs.list.length === 1 ? 'tab' : 'tabs'}<Icon name="chevron" size={12}/>
      </button>
    </div>}

    {finder && visible && <div className="tabs-finder" role="dialog" aria-label="Find a tab" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setFinder(false); } }}>
      <input autoFocus type="search" aria-label="Find a tab" placeholder="Find a tab" value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && found[0]) { const id = found[0].id; setFinder(false); void go(() => tabs.select(id)); } }}/>
      <div className="tabs-finder-list">
        {found.map(t => { const l = labels.get(t.id)!; return <button type="button" key={t.id} className={t.id === tabs.active ? 'is-active' : ''} onClick={() => { setFinder(false); void go(() => tabs.select(t.id)); }}>
          <Icon name={l.icon} size={15}/><span><EmojiText text={l.title}/></span><small>{t.pinned ? 'Pinned' : l.detail}</small></button>; })}
        {!found.length && <p>No open tab matches.</p>}
      </div>
      <div className="tabs-finder-actions">
        <button type="button" disabled={!tabs.canReopen} onClick={() => { setFinder(false); reopen(); }}>Reopen closed tab<kbd>Alt Shift T</kbd></button>
        <button type="button" disabled={tabs.list.every(t => t.pinned || t.id === tabs.active)} onClick={() => { setFinder(false); tabs.closeOthers(); say('Closed other tabs', true); }}>Close other tabs</button>
      </div>
    </div>}
    {finder && visible && <div className="tabs-finder-scrim" onPointerDown={() => setFinder(false)}/>}

    {menu && menuTab && <div className="tabs-menu" role="menu" aria-label="Tab actions" style={{left: Math.min(menu.x, window.innerWidth - 220), top: menu.y + 4}}>
      <button role="menuitem" type="button" onClick={() => { setMenu(null); tabs.togglePin(menuTab.id); focusTab(menuTab.id); }}>{menuTab.pinned ? 'Unpin tab' : 'Pin tab'}</button>
      {!menuTab.pinned && <button role="menuitem" type="button" onClick={() => { setMenu(null); closeTab(menuTab.id); }}>Close tab</button>}
      <button role="menuitem" type="button" onClick={() => { setMenu(null); void go(() => { tabs.select(menuTab.id); tabs.closeOthers(); say('Closed other tabs', true); }); }}>Close other tabs</button>
      <button role="menuitem" type="button" disabled={!tabs.canReopen} onClick={() => { setMenu(null); reopen(); }}>Reopen closed tab</button>
    </div>}
    <UndoToast toast={toast} onUndo={reopen} onClose={() => setToast(null)}/>
  </>;
}
