# 2026-12-20-staging-local-sync

## Scope
One main integration from integration/staging-local-sync-dec20. Main 65df70a6face11cdaabeaf8a52831c9405d27e30, web staging run 368 at c60235d5b3a87b87900766eb34a53bd5db274f9e, its verification at e04e6b5ce69dd2b7bd0be19b8a110317e1d957e9 and local Wi-Fi sync at 93e65b1cdb1e611ec38928cee5dbba6536314f51.

## Cases
Keep Covers hover behavior and shared icons while shipping local delivery recovery, resumable files, device status, network recovery and key protection.

## Decision
Preserve both handovers. Target web staging and Android, Windows, universal macOS and iPad staging from the same merged revision. No production change.

## Verification
Verified the pre-merge staging-source marker and Git ancestry. See the individual phase records for isolated tests. Require green CI before merging and check the staging source and updater manifests after publishing.

## Follow-up
Record actual workflow results and URLs in the deployment ledger. Test physical upgrade, sleep, reconnect and locked storage. Any native rollback needs vault-aware binaries.

## Dashboard
Pending release verification. Search for this ID under RemoNook Development and append the staging evidence after checking the manifests.
