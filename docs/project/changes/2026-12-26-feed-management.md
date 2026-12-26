# 2026-12-26-feed-management

## Scope
Close the [original Phase 2 gaps](../ROADMAP.md#feeds--owner-roadmap-restored-26-december-2026) on feature/feed-management-dec26 based on d017f8c, preserving staging 389. [Usage](../../FEEDS.md).

## Cases
Find and rename subscriptions, pause automatic checks while retaining manual refresh, manage folder membership and confirm removal. Site icons are optional with local initials on failure. Import a feed in two folders without creating duplicates, resetting read flags or overwriting a custom title. Choose individual subscriptions within the workspace capacity.

## Decision
Reuse local workspace metadata. Store subscription edits and folder changes in one transaction. Merge OPML memberships by folder name and validated feed URL, resolving redirects for fresh entries. Flatten nested external paths into a single folder name. Skip smart-feed name conflicts with a warning. Keep private rules, read state, article bodies and pause flags out of exports. No sync, schema, native or production changes.

## Verification
TypeScript, 28 focused tests and guest browser checks passed. Browser fixtures cover desktop and phone, icon opt-in and fallback, aliases across refresh, pause state, folder editing, selective import, export and prior reader behaviors. OPML tests cover escaping, invalid addresses, nested paths and multiple folders.

[Staging 390](../../ENVIRONMENTS.md#subscription-management--26-december-2026) and PR checks passed. Verified a BBC Science subscription in two folders through import, rename, export, reimport and reload. The first staged fixture check missed a mocked network request after service worker activation. Isolated Playwright page routes by blocking service workers in the fixture context only. All assertions passed for desktop and emulated phone. Tested real service worker behavior separately with a disconnected reload matching all 14 paragraphs. Verified the release in the development Change log.

## Follow-up
Original Phase 3 remains pending. Physical device behavior needs separate testing. Roll back by restaging feature/feed-offline-dec26 at 89a3219f3ade70fb08f4409122ca5ffb8a52c36e.

## Dashboard
Verified 131e4ed4-4605-4b2a-a397-48d98758c6c3 in RemoNook Development → Change log.
