// Tabs in the Notes top bar (docs/TABS.md). Each tab keeps its own panes; only the tab in
// front is mounted, so a page is never edited from two tabs at once.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {tinykeys} from 'tinykeys';
import {Icon} from './icons';
import {UndoToast, type Toast} from './UndoToast';
import {shortcutAllowed} from './workspace-shortcuts';
import type {WorkspaceTab} from './WorkspacePanes';
import {EmojiText, useEmojiLibrary} from './AnimatedEmoji';
import {emojiPlainText, hasEmojiToken} from './emoji-kind.mjs';
import './workspace-tabs.css';

export type TabLabel = {title: string; icon: string; detail: string};
export type TabsApi = {
  list: WorkspaceTab[]; active: string; canReopen: boolean;
  open: (scope: string | null, background?: boolean) => void; select: (id: string) => void; close: (id: string) => void;
  closeOthers: () => void; closeToRight: (id: string) => void; duplicate: (id: string) => void; reopen: () => void; togglePin: (id: string) => void; move: (id: string, index: number) => void;
  step: (delta: number) => void; pick: (n: number) => void;
};

/** Scrolls the strip just enough to show a whole tab clear of the faded edges. */
const reveal = (strip: HTMLElement, tab: HTMLElement) => {
  const room = 32, s = strip.getBoundingClientRect(), t = tab.getBoundingClientRect();
  if (t.left < s.left + room) strip.scrollLeft -= s.left + room - t.left;
  else if (t.right > s.right - room) strip.scrollLeft += t.right - (s.right - room);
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
  const [pick, setPick] = useState(0);
  const [finderLeft, setFinderLeft] = useState<number | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [drop, setDrop] = useState<{id: string; after: boolean} | null>(null);
  const [edges, setEdges] = useState({left: false, right: false});
  const strip = useRef<HTMLDivElement>(null);
  // One tab: the top bar keeps its breadcrumbs and shows only a small + for a new tab.
  const single = tabs.list.length < 2;
  const menuRef = useRef<HTMLDivElement>(null);
  // Set when a tab closes from the keyboard, so focus lands on the tab that takes its place.
  const refocus = useRef(false);
  const finderButton = useRef<HTMLButtonElement>(null);
  const {emojis, matcher} = useEmojiLibrary();
  // Titles keep their emoji tokens for display; labels, tooltips, toasts and search use plain text.
  const plain = (tab: WorkspaceTab) => { const l = label(tab); return {...l, text: emojiPlainText(l.title, emojis), detail: emojiPlainText(l.detail, emojis)}; };
  const api = useRef({tabs, label: plain, beforeSwitch, onShowNotes, onNewTab, visible});
  api.current = {tabs, label: plain, beforeSwitch, onShowNotes, onNewTab, visible};
  const say = (text: string, undo = false) => setToast({id: Date.now(), text, undo});
  useEffect(() => { if (notice) setToast(notice); }, [notice?.id]);

  // Every switch saves first; a failed save keeps the current tab in front.
  const go = async (change: () => void) => { if (await api.current.beforeSwitch()) change(); };
  const closeTab = (id: string, fromKeys = false) => {
    const tab = api.current.tabs.list.find(t => t.id === id);
    if (!tab || tab.pinned) { if (tab) say('Unpin this tab to close it'); return; }
    void go(() => { refocus.current = fromKeys; api.current.tabs.close(id); say(`Closed “${api.current.label(tab).text}”`, true); });
  };
  const openFinder = () => {
    const {list, active} = api.current.tabs;
    setMenu(null); setQuery(''); setPick(Math.max(0, list.findIndex(t => t.id === active))); setFinderLeft(strip.current?.getBoundingClientRect().left ?? null); setFinder(true);
  };
  useEffect(() => {
    if (!visible) { setFinder(false); setMenu(null); }
    else if (finder) document.querySelector('.tabs-finder-row.is-picked')?.scrollIntoView?.({block: 'nearest'});
  }, [visible, finder]);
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
    bind('Shift+KeyA', run(openFinder));
    bind('BracketRight', run(() => void go(() => t().step(1))));
    bind('BracketLeft', run(() => void go(() => t().step(-1))));
    for (let n = 1; n <= 9; n++) bind('Digit' + n, run(() => void go(() => t().pick(n))));
    return tinykeys(window, keys, {ignore: (event: KeyboardEvent) => event.isComposing || event.repeat} as any);
  }, []);

  // Keep the tab in front visible when the strip scrolls sideways, and show faded edges while
  // more tabs sit out of view.
  const order = tabs.list.map(t => (t.pinned ? '+' : '-') + t.id).join('|');
  useEffect(() => {
    const el = strip.current, tab = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && tab) reveal(el, tab.parentElement as HTMLElement);
    if (refocus.current) { refocus.current = false; tab?.focus(); }
  }, [tabs.active, order, visible]);
  const measure = () => {
    const el = strip.current;
    if (!el) return;
    const left = el.scrollLeft > 1, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdges(e => e.left === left && e.right === right ? e : {left, right});
  };
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1);
      if (el.scrollLeft !== before) e.preventDefault();
    };
    el.addEventListener('wheel', wheel, {passive: false});
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      const current = el.querySelector<HTMLElement>('.is-active');
      if (current) reveal(el, current);
      measure();
    });
    watch?.observe(el);
    return () => { watch?.disconnect(); el.removeEventListener('wheel', wheel); };
  }, [visible, single]);
  useEffect(measure, [order, visible, tabs.active, single]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e.target as HTMLElement)?.closest?.('.tabs-menu')) setMenu(null); };
    window.addEventListener('pointerdown', close);
    requestAnimationFrame(() => menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus());
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const focusTab = (id: string) => requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab-id="${id}"]`)?.focus());
  const onKey = (event: React.KeyboardEvent, tab: WorkspaceTab, at: number) => {
    const list = tabs.list;
    const target = event.key === 'ArrowRight' ? list[(at + 1) % list.length] : event.key === 'ArrowLeft' ? list[(at - 1 + list.length) % list.length]
      : event.key === 'Home' ? list[0] : event.key === 'End' ? list.at(-1) : null;
    // Alt+Shift+Left or Right moves the focused tab, the keyboard way to drag it.
    if (event.altKey && event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault(); event.stopPropagation(); tabs.move(tab.id, at + (event.key === 'ArrowRight' ? 1 : -1)); focusTab(tab.id); return;
    }
    if (target) { event.preventDefault(); void go(() => { tabs.select(target.id); focusTab(target.id); }); return; }
    if (event.key === 'Delete') { event.preventDefault(); closeTab(tab.id, true); }
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault(); const r = (event.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({id: tab.id, x: r.left, y: r.bottom});
    }
  };
  const labels = useMemo(() => new Map(tabs.list.map(t => [t.id, plain(t)])), [tabs.list, label, emojis]);
  const found = tabs.list.filter(t => { const l = labels.get(t.id)!; return (l.text + ' ' + l.detail).toLowerCase().includes(query.trim().toLowerCase()); });
  const picked = Math.min(pick, Math.max(0, found.length - 1));
  const choose = (id: string) => { setFinder(false); void go(() => tabs.select(id)); };
  const menuTab = menu && tabs.list.find(t => t.id === menu.id);
  const menuAt = menuTab ? tabs.list.indexOf(menuTab) : -1;
  const closeMenu = (refocusTab = true) => { if (menu && refocusTab) focusTab(menu.id); setMenu(null); };
  const menuAction = (action: () => void) => () => { closeMenu(false); action(); };
  const onMenuKey = (event: React.KeyboardEvent) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') || [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'ArrowDown' ? items[(at + 1) % items.length] : event.key === 'ArrowUp' ? items[(at - 1 + items.length) % items.length]
      : event.key === 'Home' ? items[0] : event.key === 'End' ? items.at(-1) : null;
    if (next) { event.preventDefault(); next.focus(); return; }
    if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); event.stopPropagation(); closeMenu(); }
  };
  // Dragging: the drop line shows on the side of the tab under the pointer; the end of the strip
  // means "move to the end".
  const dropIndex = (from: number, to: number, after: boolean) => from < to ? (after ? to : to - 1) : (after ? to + 1 : to);
  const endDrag = () => { setDrag(null); setDrop(null); };

  return <>
    {visible && single && <div className="workspace-tabs is-single">
      <button type="button" className="icon-button workspace-tabs-new" aria-label="New tab" title="New tab · Alt+T" onClick={newTab}><Icon name="plus" size={15}/></button>
    </div>}
    {visible && !single && <div className="workspace-tabs" onDragEnd={endDrag}>
      <div className={`workspace-tabs-list${edges.left ? ' fade-left' : ''}${edges.right ? ' fade-right' : ''}`} role="tablist" aria-label="Open tabs" ref={strip}
        onScroll={measure}
        onDoubleClick={e => { if (e.target === e.currentTarget) newTab(); }}
        onDragOver={e => { if (drag && e.target === e.currentTarget) { e.preventDefault(); const last = tabs.list.at(-1); if (last) setDrop({id: last.id, after: true}); } }}
        onDrop={e => { if (drag && e.target === e.currentTarget) { e.preventDefault(); tabs.move(drag, tabs.list.length - 1); endDrag(); } }}>
        {tabs.list.map((tab, at) => {
          const l = labels.get(tab.id)!, selected = tab.id === tabs.active;
          const line = drop?.id === tab.id && drag !== tab.id ? (drop.after ? ' drop-after' : ' drop-before') : '';
          return <div key={tab.id} className={`workspace-tab${selected ? ' is-active' : ''}${tab.pinned ? ' is-pinned' : ''}${drag === tab.id ? ' is-dragging' : ''}${line}`}
            draggable onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', tab.id); } catch {} setDrag(tab.id); }}
            onDragOver={e => {
              if (!drag) return; e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
              if (drop?.id !== tab.id || drop.after !== after) setDrop({id: tab.id, after});
            }}
            onDrop={e => { e.preventDefault(); if (drag) { const from = tabs.list.findIndex(t => t.id === drag); tabs.move(drag, dropIndex(from, at, !!drop?.after)); } endDrag(); }}>
            <button role="tab" type="button" data-tab-id={tab.id} aria-selected={selected} tabIndex={selected ? 0 : -1}
              aria-label={`${l.text}${tab.pinned ? ', pinned' : ''}, tab ${at + 1} of ${tabs.list.length}`} title={`${l.text}\n${l.detail}`}
              onClick={() => void go(() => tabs.select(tab.id))}
              onAuxClick={e => { if (e.button === 1) { e.preventDefault(); closeTab(tab.id); } }}
              onMouseDown={e => { if (e.button === 1) e.preventDefault(); }}
              onContextMenu={e => { e.preventDefault(); setMenu({id: tab.id, x: e.clientX, y: e.clientY}); }}
              onKeyDown={e => onKey(e, tab, at)}>
              {tab.pinned ? <Icon name="pin" size={13}/> : !(l.title.includes(':') && hasEmojiToken(l.title, matcher)) && <Icon name={l.icon} size={15}/>}
              <span className="workspace-tab-title"><EmojiText catalogFallback text={l.title}/></span>
              {!tab.pinned && tab.panes.length > 1 && <Icon name="pane" size={13}/>}
            </button>
            {!tab.pinned && <button type="button" className="workspace-tab-close" tabIndex={-1} aria-label={`Close ${l.text}`} title="Close tab · Alt+Shift+W" onClick={() => closeTab(tab.id)}><Icon name="close" size={12}/></button>}
          </div>;
        })}
      </div>
      <button type="button" className="icon-button workspace-tabs-new" aria-label="New tab" title="New tab · Alt+T" onClick={newTab}><Icon name="plus" size={16}/></button>
      {(edges.left || edges.right || finder) && <button ref={finderButton} type="button" className="workspace-tabs-count" aria-haspopup="dialog" aria-expanded={finder} title="Find a tab · Alt+Shift+A" onClick={() => finder ? setFinder(false) : openFinder()}>
        {tabs.list.length} tabs<Icon name="chevron" size={12}/>
      </button>}
    </div>}

    {finder && visible && <div className="tabs-finder" role="dialog" aria-label="Find a tab" style={finderLeft == null ? undefined : {left: Math.max(16, Math.min(finderLeft, window.innerWidth - 376))}} onKeyDown={e => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) { e.stopPropagation(); setFinder(false); finderButton.current?.focus(); } }}>
      <input autoFocus type="search" role="combobox" aria-label="Find a tab" placeholder="Find a tab" value={query}
        aria-controls="tabs-finder-list" aria-expanded aria-activedescendant={found[picked] ? `tabs-finder-${found[picked].id}` : undefined}
        onChange={e => { setQuery(e.target.value); setPick(0); }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) setPick((picked + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length); requestAnimationFrame(() => document.querySelector('.tabs-finder-row.is-picked')?.scrollIntoView?.({block: 'nearest'})); }
          if (e.key === 'Enter' && found[picked]) choose(found[picked].id);
        }}/>
      <div className="tabs-finder-list" id="tabs-finder-list" role="listbox" aria-label="Open tabs">
        {found.map((t, i) => { const l = labels.get(t.id)!; return <div key={t.id} className={`tabs-finder-row${i === picked ? ' is-picked' : ''}${t.id === tabs.active ? ' is-active' : ''}`} onPointerMove={() => i !== picked && setPick(i)}>
          <button type="button" role="option" title={l.text + "\n" + l.detail} id={`tabs-finder-${t.id}`} aria-selected={i === picked} tabIndex={-1} onClick={() => choose(t.id)}>
            <Icon name={l.icon} size={15}/><span><EmojiText catalogFallback text={l.title}/></span><small>{t.pinned ? 'Pinned' : t.id === tabs.active ? 'Open now' : l.detail}</small></button>
          {!t.pinned && <button type="button" className="tabs-finder-close" tabIndex={-1} aria-label={`Close ${l.text}`} title="Close tab" onClick={() => closeTab(t.id)}><Icon name="close" size={12}/></button>}
        </div>; })}
        {!found.length && <p>No open tab matches.</p>}
      </div>
      <div className="tabs-finder-actions">
        <button type="button" disabled={!tabs.canReopen} onClick={() => { setFinder(false); reopen(); }}>Reopen closed tab<kbd>Alt Shift T</kbd></button>
        <button type="button" disabled={tabs.list.every(t => t.pinned || t.id === tabs.active)} onClick={() => { setFinder(false); tabs.closeOthers(); say('Closed other tabs', true); }}>Close other tabs</button>
      </div>
    </div>}
    {finder && visible && <div className="tabs-finder-scrim" onPointerDown={() => setFinder(false)}/>}

    {menu && menuTab && <div className="tabs-menu" role="menu" aria-label="Tab actions" ref={menuRef} onKeyDown={onMenuKey}
      style={{left: Math.max(8, Math.min(menu.x, window.innerWidth - 228)), top: Math.max(8, Math.min(menu.y + 4, window.innerHeight - 280))}}>
      <button role="menuitem" type="button" onClick={menuAction(() => { void go(() => { api.current.onShowNotes(); tabs.duplicate(menuTab.id); }); })}>Duplicate tab</button>
      <button role="menuitem" type="button" onClick={menuAction(() => { tabs.togglePin(menuTab.id); focusTab(menuTab.id); })}>{menuTab.pinned ? 'Unpin tab' : 'Pin tab'}</button>
      <hr role="separator"/>
      {!menuTab.pinned && <button role="menuitem" type="button" onClick={menuAction(() => closeTab(menuTab.id, true))}>Close tab<kbd>Alt Shift W</kbd></button>}
      <button role="menuitem" type="button" disabled={tabs.list.every(t => t.pinned || t.id === menuTab.id)}
        onClick={menuAction(() => void go(() => { tabs.select(menuTab.id); tabs.closeOthers(); say('Closed other tabs', true); }))}>Close other tabs</button>
      <button role="menuitem" type="button" disabled={!tabs.list.some((t, i) => i > menuAt && !t.pinned)}
        onClick={menuAction(() => void go(() => { tabs.closeToRight(menuTab.id); say('Closed tabs to the right', true); }))}>Close tabs to the right</button>
      <hr role="separator"/>
      <button role="menuitem" type="button" disabled={!tabs.canReopen} onClick={menuAction(reopen)}>Reopen closed tab<kbd>Alt Shift T</kbd></button>
    </div>}
    <UndoToast toast={toast} onUndo={reopen} onClose={() => setToast(null)}/>
  </>;
}
