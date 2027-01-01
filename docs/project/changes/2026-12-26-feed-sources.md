# 2026-12-26-feed-sources

## Scope
Feeds Phase 6 on feature/feed-sources-dec26 based on f124824 (#266). [Additional sources and newsletter import](../../FEEDS.md#additional-sources-and-newsletters). Web staging only.

## Cases
Subscribe to JSON Feed 1 or 1.1, a GitHub releases feed, Medium publication or Substack. Preview and import an email file, text file, pasted newsletter or selected Inbox bullet. Read, search and remove local issues. Detect duplicate text without following embedded links.

## Decision
Public subscriptions use the guarded staging frontend endpoint and existing sync. Shortcuts apply only on explicit subscription. Parse files locally using PostalMime and an inert text extraction step. Store bounded plain text and local read status in workspace IndexedDB meta. Keep issues out of public fetch, synced reading actions and OPML. Existing Email to Inbox needs no configuration change. Manual copying leaves the original untouched. No backend, DNS, production or native deployment.

## Verification
TypeScript and 40 focused tests passed. Covered discovery, public URLs, validators, malformed input, tracking images, duplicate and quota handling. Browser tests check desktop Inbox selection, desktop and phone email imports, offline paste, reload, read status, removal and no tracking or public feed requests. The initial Vite development run reloaded during dependency discovery. Added both lazy email parsing dependencies to Vite prebundling. Concurrent Vite rebuilds exhausted resources during a rerun. After restarting the test server the newsletter and core browser suites passed sequentially on desktop and phone emulation.

[Staging 394](../../ENVIRONMENTS.md#feed-sources--26-december-2026) verified PR #267 at 9655cbc, including live subscriptions, reload and private import checks.

## Follow-up
Physical device verification is pending. Rollback by restaging feature/feed-intelligence-dec26 at 87469bc50d29f14d0a917cdb2869fb5f2ffb4c8f. Earlier readers cannot show local newsletter copies or refresh JSON feeds.

## Dashboard
Verified 2d7cb7c1-47d9-4c84-be39-af2287d84811 in RemoNook Development → Change log.
