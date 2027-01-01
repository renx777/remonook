# 2026-12-21-horizontal-tabs

## Scope
Tabs slice 1, horizontal (Top) layout only, on `claude/project-thread-znywlo` from `c498a59`. Desktop and web Notes, Pages
and Collections. Vertical tabs, the Top/Side switch, groups, previews and the phone tab sheet are deferred. No deployment.

## Cases
The owner wants several open places in Notes, like browser tabs. Each tab keeps its own panes, scope, search and
history. Opening a note already open jumps to its tab. Ctrl/Cmd-click or middle-click in the sidebar opens a background
tab. Pinned tabs never navigate away and cannot be closed by accident. Closing shows Undo; Alt+Shift+T reopens with panes
and history. Find a tab filters open tabs. Upgrading keeps the saved panes as the first tab. Phones show no strip.

## Decision
A device-local tab list (`remo-tabs-v1`, account-scoped like panes) wraps today's pane state; pure rules live in
`src/workspace-tabs.mjs`. Only the tab in front is mounted, so tabs add no second writer to a page. Switching saves
pending edits first and stays put if saving fails. Web keys use Alt (browsers keep Ctrl+T and Ctrl+W); Mac also accepts
Control. Pins are device-local in this slice: syncing them needs a new synced field, which needs coordination. The tab
in front is still written to `remo-panes-v1`, so rolling back to an older build reopens the same place. No schema or
sync change.

## Verification
TypeScript and `npm run build` passed. `npm test`: 1,136 of 1,143 passed on the first run; 6 needed a built `dist` and 1
was the shortcut reference count. After the build and the test update, those 15 tests passed. New tests:
`tests/workspace-tabs.test.mjs` (12) and `tests/tabs-app.test.mjs` (app flow). Chromium guest checks at 1280 px light
and dark and 390 px: no page errors, no horizontal overflow, strip hidden on the phone. Screenshots in
`docs/screenshots/tabs/`. Not tested: Windows, macOS and iPad apps, signed-in sync, screen readers.

## Follow-up
Synced pins (needs owner approval for the new synced field), a "page is in Trash" state with Restore, middle-click from
outline links, then slice 2 (groups, previews, whole-view tabs) and the phone sheet. Independent review before merge.

## Dashboard
Pending: this session cannot confirm which RemoNook account is the confirmed test account, so the RemoNook Development
mirror was not written. Next action: mirror this summary with the same ID after confirming the account.
