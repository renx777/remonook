# 2026-12-31-tabs-in-top-bar

## Scope
Tabs layout only, on `claude/project-thread-znywlo` (PR 241) after `3ae00a0`: `src/main.tsx` (where the strip mounts and
one class on the top bar), `src/WorkspaceTabs.tsx`, `src/workspace-tabs.css`, `docs/TABS.md`, `tests/tabs-app.test.mjs`.
No sync, schema or storage change.

## Cases
The owner found that the tabs row took a full row above the top bar, even with one tab. From the mockup board "Slimmer
tabs row" (options A to E) the owner chose A: tabs inside the top bar.

## Decision
The strip mounts inside the Notes top bar, between the breadcrumbs and the right-hand controls. One tab: breadcrumbs as
before plus a small + (Alt+T). Two or more: the top bar gets `has-tabs`, breadcrumbs hide on screens over 760 px, and
tabs show as 30 px pills (190 px, shrinking to 96 px); the tab in front is filled. "N tabs" shows only when tabs
overflow; Find a tab opens under the tabs. Phones keep breadcrumbs and show no tabs, as before. All tab behaviour
(keys, menu, drag, pins, reopen, Undo) is unchanged. Notes gain 36 px of height.

## Verification
`npx tsc --noEmit` and `npm run build` passed; `npm test`: 1,147 of 1,147 passed. Screenshots `docs/screenshots/tabs/top-bar-*.png`. Chromium guest checks at 1440 px light and
dark and 1024 px with 1, 4 and 12 tabs and Find a tab: top bar ends at 48 px in every case, no page errors. iPhone 13
emulation: breadcrumbs shown, no tabs, no horizontal overflow. Not tested: native apps, screen readers.

## Follow-up
Synced pins, the Trash state, vertical tabs as a setting. Independent review before merge.

## Dashboard
Pending: the confirmed test account could not be verified from this session, so the RemoNook Development mirror was not
written. Next action: mirror this summary with the same ID after confirming the account.
