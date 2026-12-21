# 2026-12-21-tabs-refinements

## Scope
Refinements to horizontal tabs (slice 1), on `claude/project-thread-znywlo`, on top of `1c538ec`. Same files as slice 1:
`src/workspace-tabs.mjs`, `src/WorkspacePanes.tsx`, `src/WorkspaceTabs.tsx`, `src/workspace-tabs.css`, the shortcut
reference, `docs/TABS.md` and tests. No sync, schema or storage-key change. No deployment from this record.

## Cases
The owner asked to review the tabs as built and improve them. Found in review: reopened tabs went to the end of the
strip instead of their old place; the tab menu could not be used from the keyboard beyond opening it; Find a tab only
opened the first match; tabs could only be reordered by mouse, with no sign of where they would land; with many tabs the
tab in front could sit under the right edge, and there was no sign that more tabs were out of view; closing with Delete
dropped keyboard focus. Missing browser basics: Duplicate tab, Close tabs to the right, double-click to open a tab.

## Decision
Closed tabs keep `at`, their place, inside the existing `closed` list of `remo-tabs-v1` (older builds ignore it).
Reopen puts each tab back there, never among pinned tabs. New rules `closeToRight` and `duplicateTab` (copy is unpinned,
shares no objects). Menu: focus moves into it, arrows, Home, End, Escape back to the tab, separators and key hints.
Find a tab: Up and Down pick, Enter opens, × per result. Alt+Shift+Left/Right moves the focused tab. Drop line while
dragging; dropping on the empty strip end moves last. Mouse wheel scrolls the strip; faded edges show hidden tabs; the
tab in front is scrolled clear of the fade. Narrow tabs show × only in front or on hover. Styles use existing tokens only.

## Verification
`npx tsc --noEmit` and `npm run build` passed. `npm test`: 1,147 of 1,147 passed. The final reveal fix changed one
component afterwards; tabs, rules and shortcut tests (17) passed again after it. Chromium guest checks at 1280 px light
and dark with 10 tabs, the tab menu and Find a tab: no page errors. Screenshots in `docs/screenshots/tabs/`. Not tested:
native apps, screen readers, touch drag.

## Follow-up
Same as slice 1: synced pins, a "page is in Trash" state, then slice 2 and the phone sheet. Independent review before
merge.

## Dashboard
Pending: the confirmed test account could not be verified from this session, so the RemoNook Development mirror was not
written. Next action: mirror this summary with the same ID after confirming the account.
