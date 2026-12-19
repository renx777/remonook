# 2026-12-19-local-sync-recovery

## Scope
Local Wi-Fi sync Phase 1 on feature/local-sync-recovery from 65df70a6face11cdaabeaf8a52831c9405d27e30. No deployment.

## Cases
With B and C already paired and online, a workspace from A used to stop at B until reconnect. A failed send could also leave an online peer stale because the last advertised vector was cached and errors were ignored. Forward accepted additions immediately, respect declined workspaces and reconcile after failures, restart and resume.

## Decision
Advertise receipt support in hello. A receiving peer echoes each batch token after storage succeeds. A receipt covers that CRDT batch only. Missing receipts and send failures trigger a fresh exchange with per-device backoff. Persisted bucket state supplies missing changes across restarts. Receipt timers are transient. Older peers continue vector exchange. No storage migration, cloud outbox change or manual resolution. Revert the engine change to return to the older delivery behavior.

## Verification
Node 24 with fake IndexedDB and simulated links passed 12 local-sync cases including dropped receipts, declines, offline relay and restart. Corrected the Bookshelf test import. Six suites passed covering buckets, improvements, large storage, atomic receipt, recovery and v3. npm run check passed. The legacy test removes receipt capability in simulation.

## Follow-up
Check native Android, Windows, macOS and iPad with real Wi-Fi, sleep, and mixed versions before release. Binary transfer and progress UI remain separate phases.

## Dashboard
Verified by reading back the matching change ID in RemoNook Development → Change log.
