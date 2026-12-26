# 2026-12-26-native-staging-parity

## Scope
Build Android, Windows, macOS and iPad staging from the deployed web source a110f797f3b7fcfcf0164e771400668a4d964416 and its Phase 8 release record e25ff4b's successor 0adf051. This branch includes all eight Feeds phases.

## Cases
Open Feeds from native staging navigation. Subscribe, refresh with cached validators and open a public article. Preserve queue and read sync, private newsletter storage and per-device widget placement.

## Decision
The Tauri webview lacks the web staging origin. Use a staging-only native command with a fixed HTTPS endpoint, no redirects, bounded input and response sizes and the shared channel check. The staging frontend Worker remains responsible for publisher retrieval. The browser path retains the same request header and endpoint. No workspace migration.

## Verification
The endpoint tests and a mocked Tauri test passed, including validator forwarding, rate-limit status and cancellation before reading results. Native release builds and physical testing are tracked below. The first CI run caught a missing optional environment lookup in the Node test harness. Restored it and rebuilt all platforms.

## Follow-up
[Release record and manifests](../../ENVIRONMENTS.md#native-staging-parity--26-december-2026) confirm Android 0.1.61, Windows and macOS 0.1.49, and iPad 0.1.17 at f073adf. Verify playback with installed voices and article loading on physical devices.

## Dashboard
Verified RemoNook Development → Change log · a601345d-68d6-438c-9df0-a0d3dc98d843.
