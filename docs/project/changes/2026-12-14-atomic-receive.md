# 2026-12-14-atomic-receive

## Scope
Sync reliability on fix/atomic-sync-receive from main 25aaf1d85a626ded97e045f3cc1ea7ac1060aad7. Found while reviewing PR 220, independently reproducible on main.

## Cases
A local edit is in flight. An incoming response contains a valid remote update but acknowledges a different operation. The caller rejects the response. All bucket and metadata changes must roll back together so a valid retry can still deliver both edits.

## Decision
Explicitly abort the IndexedDB transaction when the operation throws and drain its completion promise before rethrowing the original error. A rejected callback alone allowed queued bucket writes to commit. The transaction stays open through IndexedDB operations only. No changes to schema, queue format, user controls or merge policy. Reverting the patch restores the partial-write risk and does not recover prior writes.

## Verification
Rebuilt the test bundles and ran node tests/sync-receive-atomic.test.mjs with fake-indexeddb. Before the fix the remote prefix appeared after rejection. After the fix the received projection and metadata remain intact and a valid retry merges both edits and clears the batch.

## Follow-up
Require CI, independent review and signed-in staging before release. This does not address the concurrent move production blocker.

## Dashboard
Verified in RemoNook Development under the same ID.
