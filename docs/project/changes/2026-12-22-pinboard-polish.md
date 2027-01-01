# 2026-12-22-pinboard-polish

## Scope
Pinboard UX review fixes and polish on branch `fix/pinboard-polish` (branched from `integration/pages-theme-fonts-widgets` at `d942e4b`). Local changes only; no staging deploy or PR yet.

## Cases
Following the Guest-mode Pinboard review on staging:
1. `#tags` placed in card body/child bullets were invisible as card chips, absent from `Filter → TAGS`, and caused cards to match `Untagged`.
2. Creating or opening a drawing from Pinboard left the Pinboard `<dialog>` open in the top layer, obscuring the Excalidraw workspace; `DrawingEditor` also hardcoded only `Light` and `Catppuccin Latte` as light themes (causing dark canvases on Classic Light, Sepia, Solarized Light, and Frost).
3. In bulk-select mode with `0 selected`, the disabled `Card colour` trigger still opened its popover.
4. `Card options` popover menus near the bottom of the viewport could press too tightly against the edge; mobile (`390px`) card-editor bottom toolbars clipped `Redo note edit` horizontally.
5. `.pin-toast` and global `.toast` inverted light/dark (`var(--text)` / `var(--bg)`) creating bright white toasts on dark themes like Tokyo Night; informational guest notices rendered a checkmark icon instead of an info icon.
6. Minor UX/polish: `Archive` tab lacked a count badge, `Find a note…` did not clear/blur cleanly on `Escape`, scrolling in List view scrolled away the Pinboard tools/boards bar, and the sidebar footer announced `"Trash, 1 items"` for singular count.

## Decision
- Extended `cardLabels(node, rows = [])` and added `cardTagKeys(node, rows = [])` in `src/pinboard.mjs` to scan card title and non-code child bullets, skipping `#pin`, `#pin/*`, and system tags (backward-compatible with single-argument calls).
- Updated `src/Pinboard.tsx`:
  - Memoized `branchRows`, `pinnedCount`, and `archivedCount`; switched `labels`, `cardFilter`, `matches`, and `Card` chips to use `branchRows` + `cardTagKeys`.
  - Closed the Pinboard composer/dialog before calling `p.onDrawing?.(id)` in `create(draw)` and `Add drawing`.
  - Guarded disabled `ColourPicker` (`is-disabled`, `aria-disabled`, `tabIndex={-1}`, `preventDefault()` on disabled summary click).
  - Added `Archive` count badge when `archivedCount > 0`.
  - Added `Escape` handler on `Find a note…` (clear query first, then blur).
  - Wrapped `.pinboard-tools` and `.pin-boards` in `.pinboard-sticky`.
- Updated `src/pinboard.css`: sticky bar styling (`top: -28px` desktop / `-20px` mobile so no card text peeks above while scrolling), disabled colour trigger styling, `box-sizing: border-box` on `.pin-move > div`, theme-token `.pin-toast`, `.app:has(.pin-toast) .toast` offset to avoid overlapping toasts, and mobile (`max-width: 760px`) wrapping toolbar for `.pin-note-toolbar .pin-toolbar-actions`.
- Updated `src/usePalettePosition.ts`: increased Floating UI `flip`/`shift`/`size` padding from `8` to `12` with `boxSizing: 'border-box'` and `Math.max(120, availableHeight)`.
- Updated `src/styles.css`: switched global `.toast` to `--panel`, `--text`, `--line`, and `--toast-shadow`.
- Updated `src/main.tsx`: used `themeMode(theme)` for `DrawingEditor` and switched informational `notice` toasts to the `info` icon.
- Updated `src/SidebarFooter.tsx`: singular/plural grammar for Trash aria-label (`1 item` / `N items`).
- Added unit tests in `tests/pinboard-boards.test.mjs` for `cardLabels` and `cardTagKeys`.
- No schema, sync, or migration changes; rollback is reverting this commit/branch.

## Verification
- **Unit tests (Node `v22.23.5`):** `node scripts/prepare-tests.mjs && node --test tests/pinboard.test.mjs tests/pinboard-boards.test.mjs tests/pinboard-ui.test.mjs tests/appearance.test.mjs tests/dashboard-phase5.test.mjs` — **32/32 passed** (including new `cardLabels` / `cardTagKeys` body-tag & code-block tests).
- **Build & typecheck:** `npm run build` passed (`Offline app shell generated: 3bb3a815f40f`).
- **Project log check:** `node scripts/check-project-log.mjs origin/main` passed.
- **Headless Chrome (`1440×900` desktop & `390×844` mobile, Guest mode on local `dist/`):** 0 page errors.
  - Real keyboard shortcuts: `c` opened note composer (`bodyAfterC: ""`, no leak), `l` opened checklist composer (no leak) and `Enter` created `Checklist item 2`, `/` focused `Search pinned notes` with `searchValueAfterSlash: ""`, and `Escape` cleared query first then blurred.
  - Body `#quick` tag rendered as card chip, appeared in `Filter → TAGS`, and did not match `Untagged` (`0` hits).
  - `Archive` tab showed `Archive 1` badge after archiving `Groceries`.
  - Select mode (`0 selected`): `Card colour` trigger had `aria-disabled="true"`, `tabindex="-1"`, and stayed closed when clicked.
  - `Card options` popover fit within `1440×900` (`x: 500, y: 11.98, width: 232, height: 690.69`, `overflow-y: auto`); Trash button announced `"Trash, 1 item"`.
  - Sticky `.pinboard-sticky` pinned flush at scroll top (`stickyTopBefore: 162 → stickyTopAfter: 48` at `scrollTop: 700`) with zero peeking text.
  - `New drawing` and modal `Add drawing` both left only `dialog[aria-label="Create a drawing"]` open (closing `PinDialog`), with light Excalidraw canvas in `Sepia` and dark canvas in `Tokyo Night`.
  - Guest `New voice note` toast on `Tokyo Night` used dark surface `rgb(36, 40, 59)`, text `rgb(220, 227, 249)`, info icon, and stacked cleanly above `.pin-toast` without overlap.
  - Mobile `390×844` card editor bottom toolbar showed all 9 icons cleanly with zero horizontal overflow (`scrollWidth: 370, clientWidth: 370`, `redoRight: 380 <= 390`).
  - Visually inspected captured screenshots (`pin-01` through `pin-08`).
- **Not tested:** signed-in sync/account flows, `/api/link-preview` on staging, physical touch-device swipe gestures.

## Follow-up
- `/api/link-preview` returned HTTP 422 for `example.com` during staging review (graceful fallback renders); investigate separately if needed.
- Shared Notes top-bar buttons on Pinboard (`Hide completed bullets`, `Outline options`) left unchanged to avoid unrelated `src/main.tsx` chrome regressions.
- Sidebar footer status text truncation (`"On this device · not signed"`) at `1440px` left as a minor follow-up.
- Push to staging / open PR only after owner confirmation.

## Dashboard
Pending — no authenticated RemoNook test-account connector is available in this environment. Mirror under `RemoNook Development → Change log` with ID `2026-12-22-pinboard-polish` once connected.
