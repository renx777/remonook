# 2026-12-21-emoji-tokens-as-codes

## Scope
Fix. Branch claude/project-thread-th6g3t from integration/tabs-staging-dec21 (5f59c47), PR into that integration branch. Reported by the owner from the Android app: animated emojis show as codes.

## Cases
- Reproduced in guest mode: a note "Ideas 🚀 and 🔥" made with the emoji picker renders correctly in the outline and breadcrumbs, but shows as `Ideas :noto_1f680: and :noto_1f525:` in the new tab strip and Find a tab list (staging only) and in Ctrl+K / Jump to results (main and staging).
- The Pages list and the page title textarea also printed raw tokens.
- A catalog token whose emoji record has not reached a device (partial sync, older backup) printed as code everywhere, even in the outline, because only tokens in the emoji table were matched.

## Decision
- Tab titles, Find a tab, Jump to results, the Pages list and page titles render through `EmojiText`. The page title draws its emoji over the textarea while it is not focused, like `LiveTitleInput`; editing still shows the source tokens.
- Aria labels, tooltips, toasts and tab search use `emojiPlainText` (emoji-kind.mjs): catalog tokens become their Unicode emoji, custom tokens their fallback character.
- `EmojiText` turns unknown catalog tokens into their Unicode emoji instead of printing code. Stored text is unchanged; no schema or sync change. Rollback: revert the commit.

## Verification
- Playwright on the dev server, guest mode: no `:noto_` text left in the tab strip, Find a tab, Jump to, page title or Pages list; screenshots in the PR.
- `npm run build` passed. `npm test`: 1152/1153 before updating rough-annotations' assertion, which expected the raw token when no record exists; it now expects the emoji kept whole inside the mark. Targeted re-run passed.
- Not checked on a real Android device.

## Follow-up
- Page body (Markdown editor) still shows tokens as text; tokens rarely reach it because the page body has no emoji picker.
- Other plain-text surfaces (calendar, dashboard widgets) were not audited one by one; the `EmojiText` fallback covers only components that already use it.

## Dashboard
Pending: owner review of the PR, then a staging redeploy of the integration branch.
