# 2026-12-26-feed-intelligence

## Scope
Feeds Phase 5 on feature/feed-intelligence-dec26 based on d5e989f (#264). [Usage](../../FEEDS.md#keyword-alerts-reading-queue-and-duplicates). Web staging only.

## Cases
Monitor a topic using all or any terms, restrict to headlines and exclude noise. Reading a match removes the alert. Add a story offline, prioritize it, reload and remove it independently of bookmarks and downloads. Expand tracking variants while keeping distinct articles with matching titles separate.

## Decision
Reuse smart group fields and workspace sync. Monitoring is an in-app unread view over refreshed items. The bounded queue uses one key per normalized link, ordered by rank with a URL tie-breaker, and excludes downloaded content. Matching is reversible and preserves original source links. No background notification service or database migration.

## Verification
TypeScript, 78 focused tests and both local browser suites passed. Unit coverage includes replayed concurrent queue additions, synced rules, exclusions, order after cache loss and address normalization. Guest browser coverage includes desktop and phone emulation. Staging sync check extended to test offline queue addition.

[Staging 393](../../ENVIRONMENTS.md#feed-intelligence--26-december-2026) passed all three guest browser suites on desktop and emulated phone and the signed-in offline queue test. PR build and project log passed.

## Follow-up
Verify on physical devices. Roll back by restaging feature/feed-learning-dec26 at dbb197246a1cc1c3bc3e2da7adafa69755a46455. Earlier readers cannot display the queue or apply advanced rules.

## Dashboard
Verified c357e4d3-bb3d-41f7-a242-6c49623e65c0 in RemoNook Development → Change log.
