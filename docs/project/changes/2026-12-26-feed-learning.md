# 2026-12-26-feed-learning

## Scope
[Feeds Phase 4](../ROADMAP.md#feeds--owner-roadmap-restored-26-december-2026), web staging, feature/feed-learning-dec26 on c676105 (#262). [Reader actions](../../FEEDS.md#learn-from-an-article).

## Cases
Turn saved passages into an editable Page without overwriting edits on repeat visits. Save a linked pin and reuse it after unpinning. Convert selected text or a saved note into a Study Desk question and answer. Open YouTube links in the lesson workspace and skip article extraction.

## Decision
Reuse ordinary workspace bullets, Page bodies, Traits, Pinboard and study derivation. The bookmark source records the destination type for lookup. Keep generated items separate from article annotations. Copy highlights once and fall back to the excerpt. No separate database, download sync, provider key or backend change.

## Verification
TypeScript and 74 focused tests passed. Covered repeat actions, edited Page preservation, bucket roundtrip, active cards, source links and video URL variants. Local Chromium desktop and phone emulation verified pin, selected passage to study card, Page creation, reload and YouTube lesson navigation. Updated the existing reader test to target Your note after the second textarea made its selector ambiguous.

A phone test reloaded immediately after smart feed creation and lost that change during the typing debounce. Feed mutations now start the existing durable save queue immediately. Both browser suites passed locally on desktop and emulated phone after the fix.

[Staging 392](../../ENVIRONMENTS.md#feed-learning--26-december-2026) passed both guest suites and signed-in sync. Opening the editor offline on first visit timed out. Offline actions on BBC Science passed in a service-worker-controlled tab after reload.

## Follow-up
Physical device checks and publisher playback remain separate. Restage feature/feed-sync-dec26 at 27e37793167f16dbcaf62aeed972d29f998676cc to roll back the UI. Created items remain workspace content.

## Dashboard
Verified a0f84448-ee71-4277-af96-f1851e0396dc in RemoNook Development → Change log.
