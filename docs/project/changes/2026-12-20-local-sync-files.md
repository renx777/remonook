# 2026-12-20-local-sync-files

## Scope
Local Wi-Fi sync Phase 2 on feature/local-sync-files, stacked on feature/local-sync-recovery at 428430f26f1c6f6abca72bceda4cde421c1d617e. Main base 65df70a6face11cdaabeaf8a52831c9405d27e30. No deployment.

## Cases
A missing file previously blocked applying the entire workspace. Retain its manifest entry while typing or restarting, honor explicit purges and publish the verified file without resetting editor history. Keep pending folder copies and write late arrivals. Large whole-file messages exceeded the native envelope once encoded. Interruptions forced restarts.

## Decision
Use a background pull queue with three active files and one outstanding 512 KiB part per file. Retry on other paired devices. Store complete prefixes under workspace-local meta keys and validate size and SHA-256 before publication. Keep book originals separate. Only local adoption records peerMissing. No database version or cloud protocol change.

Older sources ignore offset and return a whole file. Older receivers can request whole files up to 47 MiB from upgraded sources. Upgrade both ends for resumable large transfers. Before downgrading a receiver finish pending transfers so an older client cannot mistake absent files for removals.

## Verification
TypeScript, 17 local sync tests and 11 related suites passed. Node 24 with fake IndexedDB, simulated transports and a mocked folder bridge. Tested resume after restart, editing with missing assets, silent peer fallback, corrupt data, compatibility, purge and folder refresh. A separate 49 MiB synthetic file arrived in 98 parts, largest JSON message 699195 characters. SHA-256 matched.

## Follow-up
Test on native devices across sleep, storage pressure and network changes. The 64 MiB file limit remains. Hash validation still reads a full file in memory and temporary storage needs space for the prefix and completed file. No native release. Device status UI remains Phase 3.

## Dashboard
Verified by reading back this ID under RemoNook Development → Change log.
