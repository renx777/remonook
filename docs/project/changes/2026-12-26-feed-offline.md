# 2026-12-26-feed-offline

## Scope
[Feeds Phase 4](../../FEEDS.md) on feature/feed-offline-dec26, based on docs/feed-notes-staging-388 at 688f609. Chose offline reading to close the excerpt-only gap. Web staging only.

## Cases
Explicitly save readable text, find a download after reload, open it without an article request, update it safely, retain it after unsubscribe and remove it without disturbing saved notes. Protect against failed fetches, empty responses and storage limits.

## Decision
Keep a small index and individual bodies in workspace IndexedDB metadata. Store both atomically. Cap downloads at 100 articles and 20 MiB per workspace. No app-driven eviction, server changes, account sync changes, new permissions or database migrations. The existing offline shell must be cached before a disconnected launch.

## Verification
26 focused checks passed. TypeScript and guest fixtures passed on desktop and emulated phone.

## Follow-up
Physical devices and signed-in use require separate verification. Roll back by staging feature/feed-notes-dec26 at dbad548b7655811bc51649dd8e272c4f544811bb. Downloads remain dormant.

## Dashboard
Verified 1a77e70b-3c0c-40bc-8d2f-ea6fe60c6e01 in RemoNook Development → Change log.
