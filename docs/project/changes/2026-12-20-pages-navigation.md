# 2026-12-20-pages-navigation

## Scope
Web staging only on feature/pages-navigation-dec20, based on main c498a59cbad70ffed3ebedb874df162bb537998d. Includes the prior deployment ledger. No native or production release.

## Cases
A document could be difficult to find outside its parent. Pages used a list glyph, collections repeated several decoration icons, and opening the phone drawer required reaching the top bar. Whitespace counting undercounted unspaced languages.

## Decision
Keep Pages in Notes for nested context, backups, references, per-page history, formatting, focus, flashcards and editing. Add a searchable Pages directory under Library, derived on demand from existing titles and bodies. Show parents, recent edits and a star filter. Create at Notes root from the directory and preserve contextual creation under bullets. Use a file glyph. Use cached word segmentation for immutable editor blocks where available. Keep the whitespace fallback.

One finger from 8–40 CSS pixels inside the left margin opens phone navigation. Swipe left inside the drawer to dismiss. Preserve the menu button, native scrolling, editor selection, horizontal scrollers, readers and two-finger shortcuts. Collection rows use a single layout shortcut. Ordinary branches retain media discovery hints. Keep independent music and mindmap commands.

## Verification
Run TypeScript, Pages, history, sidebar and music tests plus scripts/e2e-page-directory.mjs and the three existing Pages browser suites. Check the live source marker after deployment.

## Follow-up
Check touch navigation with mobile Safari and Android system edge gestures. Keep the existing concurrent block move production blocker open. No change to storage, sync, or backup formats. Web rollback target is main c498a59.

## Dashboard
Pending live evidence. Search this ID under RemoNook Development → Change log and record the branch, revision and verification.
