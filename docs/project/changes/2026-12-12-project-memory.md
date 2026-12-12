# 2026-12-12-project-memory

## Scope
Project continuity · docs/project-memory. Independent documentation and pull request checks based on c0d83a5. No application or deployment changes.

## Cases
A new session can lose the meaning of a phase number, mistake a staging branch for main or repeat parked work. Each change needs a readable record, including architecture, cases, feature updates, fixes, verification and consequential discussions.

## Decision
Keep permanent records in Git and a summary in the confirmed test outline. Use a dated ID to reconcile both. A read-only PR workflow checks change records and handover references without private credentials. Dashboard updates require a connected agent. No app schema changes. Revert the workflow separately if needed and preserve the history.

## Verification
Checked main, open PRs, staging marker and earlier deployment records. Verified nine tracker entries with Traits, the planning sections, tasks and one matching change ID through MCP. Local checks cover missing records, unlinked handovers, incomplete entries and a pending mirror. No production or native testing was needed for this change.

## Follow-up
Review the PR before adoption. Coordinate a merge with the active staging stack because main pushes can redeploy staging. The reconstructed history is selective. Reconcile outstanding evidence and dashboard entries at handoff.

## Dashboard
Verified in RemoNook Development → Change log on 12 December 2026. The tracker and roadmap summarize prior phases. The connector created nested bullets and tasks. Custom supertag definitions, document pages and a saved table layout were not provisioned.
