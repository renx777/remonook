# 2026-12-20-local-sync-status

## Scope
Local Wi-Fi sync Phase 3, feature/local-sync-status on feature/local-sync-files at 74f6dcf05e75b6e9da731e12ab716e435b48e1da. Includes recovery and transfer work from phases 1 and 2. No deployment.

## Cases
A green sidebar dot appeared while offline and the account menu timestamp reflected a manual request. Show save errors, network availability, pending deliveries and local downloads. Open device settings from the sidebar and profile. Expand a workspace for per-peer confirmation and file progress.

## Decision
Compare both directions of the note vectors. A matching hello can request one echo so both parties can verify. A receipt alone cannot confirm a workspace. Store only the last match time locally per workspace and peer. Disconnect clears current confirmation. Older peers ignore echo and can remain unconfirmed until the next exchange. Download progress measures saved bytes of currently pending files on this device. UI subscriptions are separate from editor reconciliation. No schema migration. Reverting the change restores prior UI and ignores echo requests.

## Verification
TypeScript passed, 19 simulated local tests and 13 related test suites passed. Checked settings with a simulated native bridge in Chromium at 350 and 600 px, including no horizontal overflow, rename, disable and manual pairing entry.

## Follow-up
Verify pairing, sleep, mixed versions and file progress on physical Android, Windows, macOS and iPad. Confirmed note vectors do not establish remote file availability. Phase 4 covers network recovery and device trust.

## Dashboard
Verified the matching ID under RemoNook Development → Change log.
