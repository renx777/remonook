# 2026-12-22-pages-markdown

## Scope
Pages workstream, Markdown syntax. Branch claude/project-thread-kzyk27 based on integration/pages-theme-fonts-widgets (PR 240) at d942e4b, so it includes the latest Pages work. Local builds only. No deployment, data migration or native build.

## Cases
The owner asked for Markdown syntax inside Pages alongside the existing formatting options. Before this change, typed headings, lists, tasks, quotes, code, dividers, bold, italic, strike and inline code already converted through Tiptap's StarterKit. These did not:
- Pasted Markdown source stayed plain paragraphs with literal `#`, `-` and `|` characters.
- Typed `[label](url)`, `==highlight==`, `++underline++`, `> [!NOTE]` and `| a | b |` stayed text.
- Typing `![alt](url)` left a stray `)` after the image.
- Task list items showed the checkbox above the text, because the CSS targeted a `data-type="taskItem"` attribute that Tiptap 3 doesn't render.

## Decision
Add input rules for links (http and https only, through safeLink), highlight (the default yellow mark the toolbar writes), underline (Tiptap's `++` syntax) and callouts. Enter on a top-level `| a | b |` line makes a table. Replace the stock image rule. Paste decides per clipboard: rich HTML pastes as before; Markdown-looking plain text is parsed (single lines inline); other plain text, Ctrl/⌘+Shift+V and code paste literally. Literal paste skips StarterKit paste rules, so `2 * 3 * 4` no longer becomes italic on paste. Typing `2 * 3 * 4` still italicises the middle number as it did before. Fix the task list selector. List the syntax in the shortcuts sheet.

Storage is unchanged: Pages already save Markdown, and no new parser token was added, so existing page text loads exactly as before. Rollback is a revert of the branch commit.

## Verification
- `npx tsc --noEmit` passed.
- `node --test tests/page-markdown.test.mjs tests/keyboard-shortcuts.test.mjs tests/pages.test.mjs tests/page-history.test.mjs`: 22 passed.
- `npm test`: 1138 of 1144 passed before a build; the 6 failures needed `dist`. After `npm run build` those 13 tests in production, seo and offline files passed.
- Local Vite server, Chromium: `e2e-pages-markdown.mjs` (new, 1280 and 390 px, three runs), `e2e-pages-writing.mjs`, `e2e-pages-reliability.mjs` and `e2e-page-directory.mjs` passed.
- Not tested: real touch keyboards (Android and iOS autocorrect can change how input rules fire), IME input, Safari and Firefox clipboard data, native builds, signed-in sync.

## Follow-up
Device checks on Android and iPhone keyboards. Possible later: a Markdown source view toggle, `==` and `++` in imported files.

## Dashboard
Pending: this cloud session can't read the test account's Agent desk or Change log. Add the entry at the next session with access.
