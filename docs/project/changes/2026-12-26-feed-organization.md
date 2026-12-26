# 2026-12-26-feed-organization

## Scope
[Feeds Phase 2](../../FEEDS.md) on feature/feed-organize-dec26, based on web staging integration/kanban-staging-dec25 at b2ed9e6db1508c4cc9c4ce503db88b88b2e12690. Preserves Kanban and Phase 1. No production, native or sync changes.

## Cases
Group subscriptions across folders, save search phrases, exclude unwanted terms, preview counts, filter by publication time and reverse reading order. Combine these with Unread, Saved and search. Delete the group without deleting its contents. Keep cached excerpts and previous reading behavior.

## Decision
Use a separate feed-group-v1: prefix in workspace IndexedDB metadata. Update membership atomically on unsubscribe. Match literal phrases locally against the existing normalized feed index. Keep OPML subscription-only. No schema migration or durable outbox change.

## Verification
TypeScript and 22 focused tests passed. Desktop and emulated phone passed. Guest Chromium tests use intercepted feeds, including reload, group editing, filtered results, deletion, read flags, article fallback and bookmarks. Unit tests cover literal phrases, exclusion priority, date boundaries and undated articles.

[Staging 387](../../ENVIRONMENTS.md#feed-organization--26-december-2026) and PR checks passed. Verified the deployed guest reader on desktop and emulated phone with fixtures. In a separate guest session a real BBC Science subscription returned 16 keyword matches after reload and the full article opened. Verified staging evidence in the development Change log.

## Follow-up
Physical devices and signed-in use remain unverified. Roll back by staging the base revision above. Group records remain dormant.

## Dashboard
Verified c8f221db-f7a2-48d3-8534-a658d7e2035f under RemoNook Development → Change log.
