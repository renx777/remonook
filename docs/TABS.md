# Tabs

Notes can hold several open places at once, as tabs across the top of the Notes view. Each tab keeps its own
panes (Alt+R): scope, search, back and forward history, widths and collapsed branches. Slice 1 of the plan
(design canvas "RemoNook tabs mockup", 21 December 2026) covers Notes, Pages and Collections, on desktop and web.

## Behaviour

- **One strip, Notes only for now.** It appears above the top bar in Notes. Other views (Calendar, Tasks…) are not tabs
  yet. Phones (760 px and narrower) show no strip; a tab sheet comes in a later slice.
- **Opening:** a sidebar or Jump to choice opens in the current tab. Ctrl-click, Cmd-click or middle-click a starred or
  pinned note in the sidebar opens it in a new background tab. A note that is already open in another tab jumps to that
  tab; an untouched new tab is dropped when that happens. A pinned tab never navigates away: choosing another note from
  it opens a new tab.
- **New tab** (+ or Alt+T) opens Notes home and Jump to.
- **Closing** (×, middle-click, Delete on a focused tab, Alt+Shift+W) shows Undo for six seconds. Pinned tabs must be
  unpinned first. Closing the last tab leaves a Notes tab, never an empty strip.
- **Reopen closed tab** (Alt+Shift+T, the tab menu or Find a tab) brings back the last closed tab with its panes and
  history. The last 10 close actions are kept; "Close other tabs" is one action.
- **Pinning** (right-click or the context-menu key on a tab): pinned tabs show only their icon and sit first.
- **Reorder** by dragging a tab within its group (pinned or not).
- **Find a tab** (Alt+Shift+A or the "N tabs" button) filters open tabs by title and place; Enter opens the first match.
- **Keys:** Alt+T, Alt+Shift+W, Alt+] and Alt+[, Alt+1–8 and Alt+9 for the last tab, Alt+Shift+T, Alt+Shift+A. Mac also
  accepts Control in place of Alt. Browsers reserve Ctrl+T and Ctrl+W, so the web app does not use them. In the strip,
  arrow keys, Home and End move between tabs (one tab stop).
- **Removed notes:** a tab whose note was deleted shows "Removed note"; opening it returns that tab to Notes home, as
  panes already do.

## Saving and sync

- Tabs are stored on this device only, per account and workspace, in `remo-tabs-v1` (`src/workspace-tabs.mjs`). They are
  view state and never enter the synced document. The tab in front is also written to `remo-panes-v1`, so an older build
  opens the same place.
- Upgrading wraps the saved panes into the first tab.
- Pinned tabs are kept on the device in this slice. Syncing pins needs a new synced field, which needs coordination
  under AGENTS.md, so it is a separate change.

## Pages concurrent edits

Only the tab in front is mounted, so a page is never edited from two tabs at once and tabs add no second writer.
Switching tabs saves pending edits first (the same flush as changing views); if saving fails, the current tab stays in
front and the error is shown. A tab that comes back mounts the editor from the current document, so edits from other
devices are already there.

## Code

- `src/workspace-tabs.mjs`: pure tab rules (open, close, reopen, pin, move, select, load and migrate).
- `src/WorkspacePanes.tsx`: `useWorkspacePanes()` keeps panes per tab; every pane action applies to the tab in front.
  `views.tabs` is the tab API.
- `src/WorkspaceTabs.tsx`, `src/workspace-tabs.css`: the strip, Find a tab, the tab menu, keys and the Undo toast.
- Tests: `tests/workspace-tabs.test.mjs` (rules), `tests/tabs-app.test.mjs` (app), `tests/panes-app.test.mjs` (panes).
