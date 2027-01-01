# 2026-12-26-feed-notes

## Scope
[Feeds Phase 3](../../FEEDS.md) on feature/feed-notes-dec26, stacked on docs/feeds-staging-387 at 5556a14. The next phase was interpreted as connecting reading to existing Notes. No server, production, native or schema changes.

## Cases
Save a passage alone, attach a thought, or write a standalone note. Reopen a saved passage and jump to the text. Preserve prior titles and notes. Repeated identical captures reuse existing bullets. Missing or ambiguous text leaves the saved quote accessible.

## Decision
Use existing bookmarkNote and workspace commit paths. Feed quote bullets have a feed-quote- ID prefix and retain editable text. A thought can sit under a quote. Rebuild browser ranges by exact matching instead of attaching potentially incorrect offsets to a different article snapshot. The normal workspace persistence and sync model applies. No automatic capture of publisher text.

## Verification
25 focused tests passed, including quote nesting, duplicate prevention, preserving existing titles, ambiguous matches and bounds. Guest checks use simulated feeds. Looking in the default Notes view after unsubscribe initially failed because the ordinary Notes filter excludes bookmark roots. Added Open in Notes using existing outline routing. Desktop and emulated phone verified the nested thought survives unsubscribing and resubscribing. TypeScript passed.

[Staging 388](../../ENVIRONMENTS.md#feed-notes--26-december-2026) and PR checks passed. Guest browser tests passed on deployed desktop and emulated phone. A real BBC Science passage, highlight restoration and opening the linked thought after reload also passed in a separate guest session. Verified the release entry in the development Change log.

## Follow-up
Physical-device selection and signed-in cross-device propagation require separate verification. Roll back by restaging feature/feed-organize-dec26 at d671c1ff9511bab0f533c7ae8958cb8303da7dd2. Saved bullets and bookmarks remain ordinary workspace records.

## Dashboard
Verified 140c6221-b6d5-414b-b937-add4b0f57431 in RemoNook Development → Change log.
