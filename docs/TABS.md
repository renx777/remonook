# Tabs

Notes can hold several open places at once, as tabs across the top of the Notes view. Each tab keeps its own
panes (Alt+R): scope, search, back and forward history, widths and collapsed branches. Slice 1 of the plan
(design canvas "RemoNook tabs mockup", 21 December 2026) covers Notes, Pages and Collections, on desktop and web.

## Behaviour

- **In the top bar, Notes only for now.** Tabs never take a row of their own (option A of the "Slimmer tabs row" board,
  chosen 31 December 2026). With one tab the top bar shows its breadcrumbs and a small + for a new tab. With two or more,
  the tabs stand in for the breadcrumbs as soft pills, and the tab in front is filled; its full path shows on hover
  and Go to parent still works. Other views (Calendar, Tasks…) are not tabs yet. Phones (760 px and narrower) show the
  breadcrumbs and no tabs; a tab sheet comes in a later slice.
- **Opening:** a sidebar or Jump to choice opens in the current tab. Ctrl-click, Cmd-click or middle-click a starred or
  pinned note in the sidebar opens it in a new background tab. A note that is already open in another tab jumps to that
  tab; an untouched new tab is dropped when that happens. A pinned tab never navigates away: choosing another note from
  it opens a new tab.
- **New tab** (+, Alt+T, or a double-click on the empty part of the strip) opens Notes home and Jump to.
- **Closing** (×, middle-click, Delete on a focused tab, Alt+Shift+W) shows Undo for six seconds. Pinned tabs must be
  unpinned first. Closing the last tab leaves a Notes tab, never an empty strip.
- **Reopen closed tab** (Alt+Shift+T, the tab menu or Find a tab) brings back the last closed tab with its panes and
  history, in the place it had in the strip. The last 10 close actions are kept; "Close other tabs" and "Close tabs to
  the right" are one action each.
- **Tab menu** (right-click, the context-menu key or Shift+F10 on a tab): Duplicate tab, Pin or Unpin, Close tab, Close
  other tabs, Close tabs to the right, Reopen closed tab. Arrow keys, Home and End move through it; Escape returns to
  the tab. Duplicate copies the tab's panes and history into a new unpinned tab right after it.
- **Pinning:** pinned tabs sit first and keep a short title beside the pin.
- **Labels** hide node tags and render saved emoji. Search tabs retain the literal query. Hover for the full title and path.
- **Overflow** scrolls with the wheel. Find a tab opens on the current tab and Escape returns focus to the tab count.
- **Reorder** by dragging a tab within its group (pinned or not); a line shows where it will land, and dropping on the
  empty end of the strip moves it last. From the keyboard, Alt+Shift+Left or Right moves the focused tab.
- **Many tabs:** tabs shrink from 190 px to 96 px, then scroll sideways (the mouse wheel scrolls them too); the edge that
  hides more tabs fades and an "N tabs" button appears for Find a tab. Narrow tabs show × only on the tab in front and the hovered tab.
- **Find a tab** (Alt+Shift+A, or the "N tabs" button when tabs overflow) filters open tabs by title and place. Up and Down pick a result,
  Enter opens it, and each unpinned result has its own ×.
- **Keys:** Alt+T, Alt+Shift+W, Alt+] and Alt+[, Alt+1–8 and Alt+9 for the last tab, Alt+Shift+T, Alt+Shift+A. Mac also
  accepts Control in place of Alt. Browsers reserve Ctrl+T and Ctrl+W, so the web app does not use them. In the strip,
  arrow keys, Home and End move between tabs (one tab stop). Closing a tab with Delete moves focus to the tab that
  takes its place.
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
