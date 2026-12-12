# 2026-12-12-selection-formatbar

## Scope
Fix for an outline formatting regression, requested directly by the owner. Branch fix/selection-formatbar from main 5620683. It is separate from the Pages Phase 3 assignment (2026-12-12-pages-advanced) so it can merge on its own. The work was done by opus/pages and is reported to asta/integration because it touches the shared src/main.tsx.

## Cases
- **Reported:** selecting or double-clicking text in Notes, Pinboard or a dedicated outline view no longer showed the formatting bubble. A separate **B** ("Format selected text") button had appeared in the top bar instead.
- **Expected** (docs/SELECTION-EDITING.md): selecting text opens the bubble next to the selection. A caret, an empty bullet or whitespace keeps it closed. Collapsing the selection or clicking outside hides it. Alt+F10 moves focus into it.
- **Phones** keep their long-standing design: formatting is in the edit dock above the keyboard, and the bubble stays hidden while editing (mobile.css, since PR 60).

## Decision
The cause was commit e541a63 ("Improve Page formatting and editing zoom", 8 Dec 2026). It:
- passed a new `manual` flag to the three outline `SelectionFormatting` usages, so the bubble opened only on request;
- added the top-bar trigger.

The fix:
- removes `manual` from those usages;
- deletes the trigger button, its import and its phone CSS rule.

`FloatingFormatbar` keeps the optional `manual` mode and its request event. Nothing in the outline uses them, and the existing unit test still covers them. Pages is unaffected; it has its own selection actions. There is no data or sync change. To roll back, revert this commit.

## Verification
- `tests/selection-formatting.test.mjs` passes, including a new guard: the outline renders `SelectionFormatting` without `manual`, and there is no header format button.
- New guest check `scripts/e2e-selection-formatbar.mjs` passes on a local Vite server with Chromium:
  - desktop light: double-click opens the bubble next to the word, Bold applies, collapsing hides it, Shift+Home reopens it, no header button, no overflow;
  - phone dark (390 px, touch): double-click selects the word, Bold from the edit dock applies, no overflow.
- `npx tsc --noEmit`, `npm test` and `npm run build` pass.
- `e2e-pages` and `e2e-pinboard` pass.
- Not covered: physical touch devices.

## Follow-up
Integration reviews and merges with the next coordinated staging build. Nothing is deployed from this branch.

## Dashboard
Pending: the RemoNook connector in this session returns only counts, not bullet text, so the Agent desk cannot be read or written reliably. Retry the mirror under RemoNook Development when the desk is readable, or have integration copy this summary.
