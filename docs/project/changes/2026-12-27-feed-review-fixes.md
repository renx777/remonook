# 2026-12-27-feed-review-fixes

## Scope
Feeds review fixes on claude/project-thread-d2ipg0 (PR #275), after the text size fix in [2026-12-27-feed-reader-text-size](2026-12-27-feed-reader-text-size.md). Owner approved implementing the review's fixes and suggestions. Web source and staging Worker source. On [web staging 397](../../ENVIRONMENTS.md#feed-review-fixes--27-december-2026) at c3dacc2.

## Cases
- Reader closed when the open article was marked read under Unread or Keyword alerts, and reopened by itself after switching to All. Now the open article stays listed until you move on, and a selection that leaves the results is cleared.
- Opening an article never marked it read. Now it does once per opening, with a local Manage subscriptions setting to turn it off. Marking unread while reading is respected.
- Articles over 200,000 characters or 2,000 passages were rejected. Now the beginning is kept with a note. Article pages up to 5 MB load (feeds stay at 1.5 MB).
- Lists, code and quotes became plain paragraphs. Blocks now carry an optional kind (item, code, quote). Older downloads without kinds still render.
- Refresh all fetched one feed at a time. Now four at once. Subscribing stays sequential.
- Line width control, capitalised paper names, remembered pane widths and rail, filter kept across subscriptions, unread counts in the phone picker, "Subscribed to …" notice, one-row actions in narrow lists, and automatic refresh timers that no longer restart on every feed change.
- e2e-feed-activity counted voices before the player rendered.

- Owner follow-up: reading settings and the phone reader's action buttons were too heavy. Typeface, paper and line width dropdowns became small toggles (Aa in each face, paper swatches, line width glyphs). Listen, Save offline, AI reader, Create page and Pin became one borderless tool row, with the word under each icon on phones. A saved copy's update and remove controls open from the Offline tool.

## Decision
Mark-read-on-open defaults on because most readers expect it and the review treated the old behaviour as a bug; the setting is per browser. Listen still uses only on-device voices (an earlier privacy decision). Reformatting Feeds files with Prettier and redesigning the phone reader actions were deferred to avoid churn in the open PR stack. Rollback: revert the commit.

## Verification
TypeScript, build and all 1,208 unit tests passed, including a new reader test for kinds, truncation and page size bounds. All six local Feeds browser suites passed on desktop and phone emulation, updated for read-on-open and the kept filter. Screenshots checked list rows, reader blocks, the new settings and the tool row on desktop and phone. Live publishers, signed-in sync and physical devices not checked.

## Follow-up
Verify on physical devices. Check large real news pages for Worker CPU time with the 5 MB bound.

## Dashboard
Pending: the confirmed test account was not used from this session. Add this ID at the next authorized session.
