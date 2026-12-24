# 2026-12-24-feed-reader

## Scope
[Feeds Phase 1](../../FEEDS.md) on feature/feed-reader-dec24, stacked on the web staging 384 ledger b58d2e2 (PR 249). No production, native, sync or database changes.

## Cases
Read an article alongside its subscription and headlines, resize or collapse panes, switch layouts, save to Bookmarks, adjust reading settings and return to the same position. On phones use a dedicated reader and swipe between articles. Keep cached excerpts and a publisher link when extraction fails.

## Decision
Reuse the staging frontend feed endpoint with the same public host, redirect, size and rate checks. Extract readable text on demand without storing publisher HTML or creating a bookmark. Thumbnails require opt-in. Keep relative scroll progress per browser and workspace. Share typography preferences with Bookmarks.

## Verification
Staging Worker dry-run passed. Local guest Chromium passed on desktop and emulated phone with simulated feeds, including progress restoration, shortcuts, swipe, fallback, save, refresh and unsubscribe.

## Follow-up
Check the staging marker and public publisher responses. Physical touch devices and signed-in sessions remain unverified. Roll back by restaging feature/feeds-dec24 at f607ae1ec43f8f27ae6b3d6c014e9509f8c5eb48.

## Dashboard
Verified 18e87956-605e-42d9-93ba-2caafd1c8fee in RemoNook Development → Change log.
