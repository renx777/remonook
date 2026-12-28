# 2026-12-28-sync-local-failure

## Scope
Cloud sync status in src/useCloudSync.ts, on claude/project-thread-c9o0mq, stacked on feature/feature-preferences-dec27 at 44c7d2ee43e20f6c7873879ac1d052b5ce014325. Web staging only. No server, schema or data change.

## Cases
- The owner's signed-in web staging workspace showed "Saved on device · sync pending" with no error. Cloudflare plans were paid, the staging sync server answered, and a new account synced. The server saw almost no sync requests from the owner's devices, so the run failed on the device before any request and the catch path retried quietly.
- A failure before any request (local save, outbox, attachment hashing, or a sign-in token refresh) now logs `sync_local_failure` with the step it reached. After two failures in a row it shows the reason in the sync error, which the sidebar footer and Account and sync display. Network failures and server responses keep their earlier handling. The error clears on the next run.

## Decision
Diagnose before changing sync data handling. The message names a fixed step and the error text, never note content.

## Verification
npm test: 1,209 tests, 6 failed only because no build existed; after npm run build those 3 files passed. New runtime test: a repeated token-refresh failure stays quiet once, then shows, sends nothing, and clears after a successful sync.

## Follow-up
Read the shown reason on the owner's browser and fix the underlying cause.

## Root cause (second commit)
The shown reason was "Sync stopped on this device while preparing changes (stage): Invalid sync update". `unpack` in src/sync-crdt.mjs capped base64 text at 8 Mi characters, about 6 MiB of bytes. The server allows buckets up to 8 MiB of bytes. A local bucket above 6 MiB could not be opened, so every save stopped at staging. The limit is now the base64 length of 8 MiB, and the error says which check failed and the size. Pending device edits are untouched and resume on the next run. If a bucket is truly over 8 MiB, the server's "Your workspace is full" message now appears instead.

## Dashboard
Pending: the RemoNook development dashboard is not reachable from this cloud session. Next action: mirror this summary with the same ID from a session that can reach it.
