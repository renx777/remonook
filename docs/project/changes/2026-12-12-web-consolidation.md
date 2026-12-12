# 2026-12-12-web-consolidation

## Scope
Web integration · integration/web-consolidation based on main c0d83a5. Includes PR 193 (Timeline and Tier), 196–199 (Dashboard), 200–203 (commands, Settings, Help), 204–205 (Pages) and 206–207 (project memory and agent harness).

## Cases
Deploying individual branches had replaced prior web work. A user should be able to schedule a task and event visually, move ranked entries and keep those changes after reopening, alongside the newer Pages and Dashboard functionality.

## Decision
Preserve the three source histories. Fast-forward to 1c9ea05, merge 7469764 and 888735f. The only textual conflict was in the deployment ledger. Both dated entries are retained. Use a Git merge commit so the original PR heads stay reachable. No data migration, sync Worker change, native build or production release. If staging needs recovery, verify ownership and redeploy the previous tested frontend adbcf62.

## Verification
Checked all 13 exact PR heads are ancestors of df92e6b. The web build passed. Added guest browser checks for quarter-hour task and event creation and rank changes. Both passed after reload on desktop and emulated mobile. The drag test waits for empty grades to appear before locating the target. Check CI and the staging marker for actual rollout.

## Follow-up
Verify the resulting main SHA on web staging, retain run evidence, and confirm the original PRs were reconciled. Physical device tests and release approval remain separate.

## Dashboard
Verified in RemoNook Development under Change log with the same dated ID. Agent desk records branch, scope and test plan.
