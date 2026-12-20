# 2026-12-20-pages-theme-polish

## Scope
Web staging only, feature/pages-theme-polish based on docs/pages-navigation-370 at 7ba8e5f and the live code 979dbc3e2dfc7d47b750381bafe8badf4bcaa7ca. No native build, data migration or production change.

## Cases
Media and layout glyphs crowded the outline even after consolidation. Formatting wrapped on desktop, Insert was hidden on phones and a conditional flashcard action shifted long pages. Directory matches lacked context. The picker mixed light and dark themes and showed a default accent even after customization.

## Decision
Remove branch media scanning, title badges and collection shortcuts. Keep actual content, collection navigation, page identity, mindmaps and playback in expanded music galleries. Keep the original Pages hierarchy, history, keyboard controls, focus mode and storage. Put Insert first after focus and history by zoom. Offer wrap or horizontal scrolling in narrow panes and reserve space for flashcards. Provide excerpts, sort and Enter to open. Group themes by mode, preview the reading font and resolved accent, label device mode and lower the Classic Dark sidebar contrast. Keep all theme IDs and preference formats.

## Verification
Inspected light desktop and dark phone layouts in guest Chromium. TypeScript and seven targeted suites passed. Reproduced the selection jump, then verified identical scroll offsets for link and card forms at 1280, 390 and 320 CSS pixels. All five deployed browser suites passed, including toolbar expansion, directory search, editing, long-document recovery and Appearance. [Release evidence](../../ENVIRONMENTS.md#pages-and-theme-polish--20-december-2026).

## Follow-up
Verify physical touch, screen readers and custom fonts. The separate concurrent Pages move safety issue remains open. Web rollback target is staging 370.

## Dashboard
Verified the matching change ID in RemoNook Development → Change log.
