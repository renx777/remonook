# 2026-12-14-connected-projects-desk-default

## Scope
A follow-up to Connected Projects Slice 2 ([change record](2026-12-14-connected-projects-slice2.md)), found during the owner's signed-in staging check. It runs on `claude/connected-projects-desk-default` from `main` `e4e233f`, in staging and local builds only. It makes no credential, network, Worker, schema or sync changes. [Feature record](../features/connected-projects.md).

## Cases
- An empty "Session messages" bullet added anywhere (a new or test desk) no longer hides the real desk behind "Choose a desk". The panel stays on the only desk that has threads, and the picker is still offered.
- Choosing an empty desk says "This desk has no threads yet". Before, it listed every roster assignment as "missing · 0 desk events".
- A choice made on this device still wins. A choice whose bullet is gone is ignored. Two desks that both have threads still ask the user to choose.

## Decision
- `findDesks` reports each desk's thread count (direct children not in Trash). The new `defaultDesk(desks, stored)` picks, in order: the stored choice, the only desk, then the only desk with threads. Otherwise it picks nothing. The default is never stored.
- The roster stays the bundled one for every desk. On an empty desk, the panel shows nothing instead of replaying the roster against no threads.
- **Rollback:** revert the branch. No stored data changes.

## Verification
- Owner's signed-in staging check of Slice 2 on `main` `e4e233f`, against the real desk (approved, read-only):
  - It opened on RemoNook Development › Agent desk with no picker. It showed three tasks: harness-adoption released (11 events), pages-advanced assigned (1 event) and performance-baseline released (9 events). These match the desk and the merged PRs. **Checks 1 and 2 passed.**
  - A top-level "Session messages" bullet added from another tab made the picker appear after sync, without a reload. **Check 3 (live updates) passed.**
  - Choosing that empty desk listed the whole roster as missing. That is the case this change fixes.
- `node --test tests/connected-*.test.mjs`: 35 passed. New: a `defaultDesk` unit test, and a panel case covering an empty desk next to the real one (the real one stays open, the default is not stored, and the empty desk shows a message with no "missing" rows).
- `npx tsc --noEmit`: passed. See the PR for the full-suite result.
- Not run: a staging recheck after merge.

## Follow-up
- Independent review before merge, then a quick staging recheck.
- Roster-gap notice, per-event records and the R15 fix stay as listed in the Slice 2 record.

## Dashboard
Pending. The cloud RemoNook connector returns only counts.
