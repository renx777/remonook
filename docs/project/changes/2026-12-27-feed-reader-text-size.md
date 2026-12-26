# 2026-12-27-feed-reader-text-size

## Scope
Feeds reader fix on claude/project-thread-d2ipg0, stacked on docs/native-staging-61-49-17 (3aee309, #274). Found during the owner-requested Feeds review. Web source only. On web staging 397 with the review fixes.

## Cases
Open a Feeds article, choose Reading settings and press A+ or A−. Expected: article text grows or shrinks. Actual: the number changed but paragraphs stayed at 13px at every setting, smaller than the 18px (desktop) or 20px (phone) default. Only section headings scaled.

Choose Sans, then Serif. Expected: two distinct faces. Actual: with the Nord, Dark or Tokyo Night themes, or Settings → Appearance → sans headings, Serif also rendered Inter, so the choice looked like it did nothing.

## Decision
Cause 1: the global `p { font-size: 13px }` in styles.css beat the size inherited from `.fr-paper`. `.fr-paper p` now sets `font-size: inherit`. Cause 2: Serif used `var(--title-font)`, which those themes and options set to Inter. Serif now names Newsreader with Georgia fallbacks, and Sans names the system UI stack. The shared preference key and values are unchanged, so Bookmarks reader settings carry over. Rollback: revert this commit.

## Verification
TypeScript and the production build passed. scripts/e2e-feeds.mjs now checks the rendered paragraph size against the displayed setting, after A+, and that Serif and Sans render different font families. It passed on desktop and phone emulation against a local build. With the fix removed, the same check failed (13 !== 18). The nine Feeds unit test files passed (36 tests).

## Follow-up
The full review report lists further Feeds bugs and improvements. Verify on staging after the owner approves a deployment.

## Dashboard
Pending: the confirmed test account was not used from this session. Add this ID to RemoNook Development → Change log at the next authorized session.
