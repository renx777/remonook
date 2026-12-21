// Workspace tabs: each tab keeps its own Notes panes (scope, search, history, widths, collapsed
// branches). Pure functions so the rules can be tested without React. See docs/TABS.md.
//
// State: {tabs:Tab[], active:string, closed:Tab[][]}
// Tab:   {id:string, panes:PaneView[], activePane:string, pinned?:boolean}
// Pinned tabs always come first. Closed tabs are kept in batches (one batch per close action)
// so "Close other tabs" is a single undo. A closed tab also keeps `at`, the place it had in the
// strip, so reopening puts it back where it was.

export const CLOSED_LIMIT = 10;

/** A pane with nothing open: the Notes home. */
export const freshPane = (id = 'main') => ({id, scope: null, search: '', global: false, width: 520, back: [], forward: [], collapsed: {}});

const safeId = value => typeof value === 'string' && /^[\w-]{1,100}$/.test(value);

/** True for a stored pane that the app can open. */
export function validPane(v) {
  return !!v && safeId(v.id) && (v.scope === null || typeof v.scope === 'string') && typeof v.search === 'string' &&
    typeof v.global === 'boolean' && Number.isFinite(v.width) && Array.isArray(v.back) && Array.isArray(v.forward) &&
    !!v.collapsed && typeof v.collapsed === 'object' && !Array.isArray(v.collapsed) &&
    Object.values(v.collapsed).every(c => typeof c === 'boolean');
}

const clampPane = v => ({...v, width: Math.max(320, Math.min(1600, v.width))});

function validTab(t) {
  return !!t && safeId(t.id) && Array.isArray(t.panes) && t.panes.length > 0 && t.panes.every(validPane) &&
    new Set(t.panes.map(p => p.id)).size === t.panes.length;
}

function cleanTab(t) {
  const panes = t.panes.map(clampPane);
  return {id: t.id, panes, activePane: panes.some(p => p.id === t.activePane) ? t.activePane : panes[0].id, ...(t.pinned ? {pinned: true} : {})};
}

/** Pinned tabs first, keeping each group's order. */
const ordered = tabs => [...tabs.filter(t => t.pinned), ...tabs.filter(t => !t.pinned)];

export const newTab = (id, scope = null) => ({id, panes: [{...freshPane(), scope}], activePane: 'main'});

/**
 * Reads saved tabs. Falls back to the panes saved before tabs existed (remo-panes-v1), so an
 * upgrade keeps exactly what was open, as the first tab.
 */
export function loadTabs(saved, legacyPanes, makeId = () => 'tab-1') {
  if (saved && Array.isArray(saved.tabs)) {
    const tabs = ordered(saved.tabs.filter(validTab).map(cleanTab));
    const ids = new Set();
    const unique = tabs.filter(t => !ids.has(t.id) && ids.add(t.id));
    if (unique.length) {
      const place = t => ({...cleanTab(t), ...(Number.isInteger(t.at) && t.at >= 0 ? {at: t.at} : {})});
      const closed = Array.isArray(saved.closed) ? saved.closed.filter(Array.isArray).map(batch => batch.filter(validTab).map(place)).filter(batch => batch.length).slice(-CLOSED_LIMIT) : [];
      return {tabs: unique, active: unique.some(t => t.id === saved.active) ? saved.active : unique[0].id, closed};
    }
  }
  const panes = Array.isArray(legacyPanes) && legacyPanes.length && legacyPanes.every(validPane) ? legacyPanes.map(clampPane) : [freshPane()];
  const id = makeId();
  return {tabs: [{id, panes, activePane: panes[0].id}], active: id, closed: []};
}

export const activeTab = state => state.tabs.find(t => t.id === state.active) || state.tabs[0];

/** Changes the active tab only. */
export function updateActive(state, change) {
  const current = activeTab(state);
  const next = change(current);
  return next === current ? state : {...state, tabs: state.tabs.map(t => t.id === current.id ? next : t)};
}

/** The scope a tab shows: its active pane's, ignoring searches. */
export function tabScope(tab) {
  const pane = tab.panes.find(p => p.id === tab.activePane) || tab.panes[0];
  return pane.search ? undefined : pane.scope;
}

/** An open tab that already shows this scope, so opening it again can jump there instead. */
export const findTab = (state, scope) => state.tabs.find(t => tabScope(t) === scope);

/**
 * Opens a new tab showing `scope`, right after the active tab (or after the pinned tabs when the
 * active tab is pinned). `background` keeps the current tab in front.
 * @param {{id?: string, background?: boolean}} [options]
 */
export function openTab(state, scope, options = {}) {
  const {id, background = false} = options;
  const tab = newTab(id, scope);
  const tabs = [...state.tabs];
  const at = tabs.findIndex(t => t.id === state.active);
  const firstFree = tabs.filter(t => t.pinned).length;
  tabs.splice(Math.max(at + 1, firstFree), 0, tab);
  return {...state, tabs, active: background ? state.active : tab.id};
}

export const selectTab = (state, id) => state.tabs.some(t => t.id === id) && state.active !== id ? {...state, active: id} : state;

/** Moves to the next (1) or previous (-1) tab, wrapping around. */
export function stepTab(state, delta) {
  if (state.tabs.length < 2) return state;
  const at = state.tabs.findIndex(t => t.id === state.active);
  return {...state, active: state.tabs[(at + delta + state.tabs.length) % state.tabs.length].id};
}

/** Alt+1 to Alt+8 pick that tab; Alt+9 picks the last, as browsers do. */
export function selectIndex(state, n) {
  const tab = n >= 9 ? state.tabs.at(-1) : state.tabs[n - 1];
  return tab ? selectTab(state, tab.id) : state;
}

const keep = (closed, batch) => batch.length ? [...closed, batch].slice(-CLOSED_LIMIT) : closed;
/** The tabs leaving `tabs`, each with the place it had, for Reopen. */
const leaving = (tabs, gone) => tabs.flatMap((t, at) => gone(t, at) ? [{...t, at}] : []);

/**
 * Closes a tab. Pinned tabs must be unpinned first. Focus moves to the tab on the right, or the
 * left at the end. Closing the last tab leaves a fresh Notes tab, never an empty strip.
 * `remember: false` drops an untouched tab without adding it to Recently closed.
 */
export function closeTab(state, id, makeId, remember = true) {
  const at = state.tabs.findIndex(t => t.id === id);
  const tab = state.tabs[at];
  if (!tab || tab.pinned) return state;
  let tabs = state.tabs.filter(t => t.id !== id), active = state.active;
  if (!tabs.length) {
    const fresh = newTab(makeId());
    tabs = [fresh];
    active = fresh.id;
  } else if (active === id) active = (tabs[at] || tabs[at - 1]).id;
  return {tabs, active, closed: remember ? keep(state.closed, [{...tab, at}]) : state.closed};
}

/** Closes every tab except the pinned ones and the active one, as one undoable batch. */
export function closeOthers(state) {
  const stays = t => t.pinned || t.id === state.active;
  const gone = leaving(state.tabs, t => !stays(t));
  return gone.length ? {...state, tabs: state.tabs.filter(stays), closed: keep(state.closed, gone)} : state;
}

/** Closes the unpinned tabs to the right of `id`, as one undoable batch. Focus stays or moves to `id`. */
export function closeToRight(state, id) {
  const at = state.tabs.findIndex(t => t.id === id);
  if (at < 0) return state;
  const gone = leaving(state.tabs, (t, i) => i > at && !t.pinned);
  if (!gone.length) return state;
  const ids = new Set(gone.map(t => t.id));
  return {tabs: state.tabs.filter(t => !ids.has(t.id)), active: ids.has(state.active) ? id : state.active, closed: keep(state.closed, gone)};
}

/** Opens a copy of a tab right after it, with the same panes and history, and shows it. */
export function duplicateTab(state, id, newId) {
  const at = state.tabs.findIndex(t => t.id === id);
  if (at < 0) return state;
  const {pinned, ...copy} = structuredClone(state.tabs[at]);
  const tabs = [...state.tabs];
  tabs.splice(Math.max(at + 1, tabs.filter(t => t.pinned).length), 0, {...copy, id: newId});
  return {...state, tabs, active: newId};
}

/**
 * Reopens the last closed batch, with its panes and history, each tab back in the place it had
 * (never among pinned tabs), and shows its first tab.
 */
export function reopenTab(state) {
  const batch = state.closed.at(-1);
  if (!batch) return state;
  const open = new Set(state.tabs.map(t => t.id));
  const back = batch.filter(t => !open.has(t.id));
  const tabs = [...state.tabs];
  for (const {pinned, at, ...tab} of [...back].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity))) {
    const firstFree = tabs.filter(t => t.pinned).length;
    tabs.splice(Math.max(firstFree, Math.min(tabs.length, at ?? tabs.length)), 0, tab);
  }
  return {tabs, active: back[0]?.id || state.active, closed: state.closed.slice(0, -1)};
}

/** Pins or unpins a tab. Pinned tabs sit at the start and cannot be closed by accident. */
export function togglePin(state, id) {
  const tab = state.tabs.find(t => t.id === id);
  if (!tab) return state;
  const rest = state.tabs.filter(t => t.id !== id);
  const pinnedCount = rest.filter(t => t.pinned).length;
  const next = tab.pinned ? (({pinned, ...r}) => r)(tab) : {...tab, pinned: true};
  rest.splice(pinnedCount, 0, next);
  return {...state, tabs: rest};
}

/** Moves a tab to a new index, staying within its own group (pinned or not). */
export function moveTab(state, id, index) {
  const from = state.tabs.findIndex(t => t.id === id);
  if (from < 0) return state;
  const tab = state.tabs[from];
  const pinnedCount = state.tabs.filter(t => t.pinned).length;
  const [lo, hi] = tab.pinned ? [0, pinnedCount - 1] : [pinnedCount, state.tabs.length - 1];
  const to = Math.max(lo, Math.min(hi, index));
  if (to === from) return state;
  const tabs = [...state.tabs];
  tabs.splice(from, 1);
  tabs.splice(to, 0, tab);
  return {...state, tabs};
}

/** What is saved on this device: the tabs and the recently closed list. */
export const tabsForStorage = state => ({v: 1, tabs: state.tabs, active: state.active, closed: state.closed});
