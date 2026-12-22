# 2026-12-22-tabs-polish

## Scope
Horizontal tabs in Notes on feature/tabs-polish-dec22, based on web staging 8bb949298fa203a81599426fd90cef0591e62c2f. Includes the tab and emoji portions of #242 (88866a8), excluding Pages and palette changes.

## Cases
A note named `Films :noto_1f3ac: #views #movie` exposed raw text in the strip and finder. Pinned tabs with matching icons looked identical. The finder started at the first tab even when the current tab was far away.

## Decision
Share the starred navigation label formatter for note names and ancestors. Keep explicit search queries. Use artwork in the UI and Unicode in plain text, including catalog tokens awaiting sync. Give pinned tabs compact names, highlight and reveal the current tab, and return focus on Escape. No persisted state, sync or schema changes.

## Verification
TypeScript and seven focused suites passed (workspace-tabs, tabs-app, sidebar, emoji-kind, animated-emoji-runtime, inline-emoji-app and workspace-shortcuts). Guest Chromium checked 16 tabs, resize from 1280 to 900, wheel scroll, finder focus and the hidden strip at 390 px.

The first CI and staging runs caught a source token expectation in rough annotations before publication. Scoped the pre-sync fallback to tabs and finder. All eight focused suites passed including rough annotations and a mixed synced and pending emoji tab.

[CI 773](https://github.com/renx777/remonook/actions/runs/51077591036) passed 1,156 tests. [Staging 379](../../ENVIRONMENTS.md#horizontal-tabs--22-december-2026) passed. Guest Chromium verified Movies with a clapperboard and two hidden tags in normal and pinned tabs and the finder, plus the 16-tab exercise.

## Follow-up
Check physical touch and signed-in use. Reconcile #242 on integration. Rollback by staging the previous branch claude/project-thread-0lg9cb at 8bb9492.

## Dashboard
Verified in the test account Change log by exact ID.
