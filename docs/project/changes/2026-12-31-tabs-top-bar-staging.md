# 2026-12-31-tabs-top-bar-staging

## Scope
Web staging only. `integration/tabs-top-bar-dec31` = the Habits staging branch `claude/project-thread-7i8lcg` at
`1303370` (PR 279 and everything below it) plus `claude/project-thread-znywlo` at `20180d3` (tabs in the top bar).
No main, production or backend change.

## Cases
The owner chose option A (tabs inside the top bar) and wants to try it on staging without losing the Habits work that
staging was serving.

## Decision
Merged the tabs branch on top of the Habits branch. Conflicts in `src/WorkspaceTabs.tsx` and `src/workspace-tabs.css`
kept the staging stack's emoji labels, pinned-tab titles, wheel handling and finder focus, with the top-bar layout from
the tabs branch. Rollback: redeploy `claude/project-thread-7i8lcg` with the staging workflow.

## Verification
`npx tsc --noEmit`, `npm run build` and `npm test` (1,217 of 1,217) passed on the merge. Staging run 52950731876 passed; live
marker shows `273f26a`. Guest checks on staging at 1440 px light and dark, 1024 px and iPhone 13: top bar 48 px, no errors.

## Follow-up
PR 241 still needs independent review; the same layout change reaches main through it.

## Dashboard
Pending: the confirmed test account could not be verified from this session, so the RemoNook Development mirror was not
written. Next action: mirror this summary with the same ID after confirming the account.

## Update: Habits looks
Same day, the Habits branch at `215f3cd` (Quiet glass and Soft tonal looks) merged cleanly into this branch and was
redeployed with the same workflow. `npm run build` and `npm test` (1,217 of 1,217) passed. Rollback: redeploy `273f26a`.
