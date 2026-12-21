# 2026-12-20-pages-navigation

## Scope
Web staging only on feature/pages-navigation-dec20, based on main c498a59cbad70ffed3ebedb874df162bb537998d. Includes the prior deployment ledger. No native or production release.

## Cases
A document could be difficult to find outside its parent. Pages used a list glyph, collections repeated several decoration icons, and opening the phone drawer required reaching the top bar. Whitespace counting undercounted unspaced languages.

## Decision
Keep Pages in Notes for nested context, backups, references, per-page history, formatting, focus, flashcards and editing. Add a searchable Pages directory under Library, derived on demand from existing titles and bodies. Show parents, recent edits and a star filter. Create at Notes root from the directory and preserve contextual creation under bullets. Use a file glyph. Use cached word segmentation for immutable editor blocks where available. Keep the whitespace fallback.

One finger from 8–40 CSS pixels inside the left margin opens phone navigation. Swipe left inside the drawer to dismiss. Preserve the menu button, native scrolling, editor selection, horizontal scrollers, readers and two-finger shortcuts. Collection rows use a single layout shortcut. Ordinary branches retain media discovery hints. Keep independent music and mindmap commands.

## Review

| Area | Finding and action |
| --- | --- |
| Location | A separate document store would split search, backup and study references. Keep the original nested page and provide a Library entry that opens it. |
| Findability | New page at the bottom of a long outline was hard to reach. Provide root creation and a recent list. Search the full page body and parents as well as titles. Show the path for duplicate names. |
| Writing | Keep the document sheet, sticky toolbar, per-page font size, zoom and focus mode. The existing quick selection toolbar, slash commands and heading links cover frequent actions without another permanent bar. |
| Reading | Whitespace counting missed word boundaries. Segment body blocks with Intl and cache counts by immutable block identity. The estimate includes headings. |
| Navigation | A list symbol was used for pages and for multiple layouts. Use a file glyph for a page and an actionable layout glyph for collections. Preserve regular branch hints and separate play commands. |
| Input | Keep the original keyboard, menu and two-finger routes. Add the phone drawer gesture with a minimum travel distance and direction checks. Do not require gestures. |
| Reliability | Keep per-page undo, Markdown, backup and study anchors. A concurrent block move with an offline edit is still a separate production risk. This release does not change the data model. |
| Remaining checks | Physical device drag, OS gesture competition, screen reader and signed-in multi-device editing still need verification. Defer captions and table spanning until move safety is resolved. |

## Verification
[PR 235](https://github.com/renx777/remonook/pull/235) passed CI 758 and project memory checks. TypeScript, Pages, history, sidebar and music suites passed. The directory, writing, reliability and full editor browser suites passed on web staging at 979dbc3e2dfc7d47b750381bafe8badf4bcaa7ca. The first three exercised 320, 390 and 1280 CSS pixels. One local word-count wait timed out, then passed unchanged locally and on staging. Guest Chromium emulation only. [Release evidence](../../ENVIRONMENTS.md#pages-and-mobile-navigation--20-december-2026).

## Follow-up
Check touch navigation with mobile Safari and Android system edge gestures. Keep the existing concurrent block move production blocker open. No change to storage, sync, or backup formats. Web rollback target is main c498a59.

## Dashboard
Verified the matching ID under RemoNook Development → Change log.
