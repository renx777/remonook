# 2026-12-23-kanban-board

## Scope
Unlock and polish the **Kanban (`board`) view** for `#views` collections and Supertags on branch `feature/kanban-board` (branched from `feature/daily-read-one-page` `1c81b4d`). Local changes only; no staging push yet.

## Cases
1. RemoNook already had an internal `<Board>` component, `boardColumns()`, `view.boardKey`, `view.boardExtra`, and `Columns3` icon, but `'board'` was held back in `src/bullet-views.mjs` and `VIEWS` in `src/BulletCollection.tsx`.
2. Users switching a `#views` collection to **Kanban** needed:
   - Sensible default grouping (preferring `Status`, `Stage`, `State`, `Phase`, `Priority` over arbitrary first trait like `Author`).
   - Sensible workflow column ordering (`Backlog → To do → In progress → Review → Blocked → Done → Archived`) with explicit custom order respected first.
   - A one-click starter (`Start with To do · In progress · Done`) for fresh collections with no traits yet.
   - Inline **`+ Add card`** inside any column (sets `Status: <column>` atomically on creation).
   - Inline column rename (updates all cards in that column + `boardExtra`) and empty-column removal.
   - Drag-and-drop with visual drag/drop feedback, accessible **`Move to`** dropdown on every card, nested note count badge, and hover Trash button with Undo toast.

## Decision
- Added pure helper module `src/kanban.mjs`: `preferredBoardKey`, `columnTone`, `orderedBoardColumns`, `setupDefaultBoard`, `addBoardCard`, `renameBoardColumn`, `DEFAULT_KANBAN_KEY`, `DEFAULT_KANBAN_COLUMNS`.
- Unlocked `'board'` in `src/bullet-views.mjs` (`BULLET_VIEWS = ['outline','grid','list','table','board','tier']`; `'calendar'` remains held back).
- Updated `src/BulletCollection.tsx`:
  - Added `['board', 'Kanban', Columns3]` to `VIEWS`.
  - Rendered `<Board>` even on empty collections so starter columns and `+ Add card` work directly.
  - Hid redundant `Group` control when `mode === 'board'` and synced `Columns from` to `preferredBoardKey`.
  - Upgraded `Board` and `BoardCard` with status dots, starter panel, inline rename, inline `+ Add card`, `is-dragging` / `is-over` feedback, nested note count badge, and `TrashButton`.
- Polished Kanban styling in `src/traits-block.css` using theme tokens (status dot accents, card hover elevation, inline forms, starter card).
- Updated help copy in `src/help-topics.mjs` and MCP `create_collection` description in `src/mcp-tools.mjs`.
- Added unit tests in `tests/kanban.test.mjs`.
- No sync schema breaking changes: reuses `web.bulletViews`, `web.traitViews`, and ordinary `Traits` bullets. Rollback is reverting this commit/branch.

## Verification
- **Unit tests (Node `v22.23.5`):** `node --test tests/kanban.test.mjs tests/bullet-views.test.mjs tests/mcp-new-tools.test.mjs` — **20/20 passed** (including `7/7` new in `tests/kanban.test.mjs`, covering unlocking `'board'`, `preferredBoardKey`, `columnTone`, `orderedBoardColumns`, `setupDefaultBoard`, `addBoardCard`, `renameBoardColumn`, and CRDT merge).
- **App integration tests:** `tests/bullet-collection-app.test.mjs` and `tests/smart-collections-app.test.mjs` — passed.
- **Build & typecheck:** `npm run build` passed (`Offline app shell generated: 58b83374046e`).
- **Project log check:** `node scripts/check-project-log.mjs origin/main` passed (`99` changed paths).
- **Headless Chrome (`1440×900` Daybook light & Tokyo Night dark, plus `390×844` mobile, Guest mode on local `dist/`):** `0` page errors.
  - Switched `#views` bullet to **Kanban view** → saw starter card and clicked **`Start with To do · In progress · Done`**.
  - Added cards via inline **`+ Add card`**, added custom column **`Review`**, moved `Audit onboarding copy` to `Review` via **`Move to`** select, and renamed `In progress` → `Doing` inline.
  - Visually inspected screenshots `kb-01` through `kb-04` (starter state, Daybook board, Tokyo Night dark board, mobile horizontal scroll).
- **Not tested:** pointer drag-and-drop on physical touchscreens, signed-in multi-device sync UI flow.

## Follow-up
- Unlock `calendar` layout for `#views` collections separately if requested.
- Push to staging / open PR only when requested.

## Dashboard
Pending — no authenticated RemoNook test-account connector is available in this environment. Mirror under `RemoNook Development → Change log` with ID `2026-12-23-kanban-board` once connected.
