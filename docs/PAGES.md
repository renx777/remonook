# Pages editor

## Writing and navigation

- While a page is open, Undo and Redo apply to that page’s title and body. The editor toolbar, app toolbar, menu and keyboard use the same history. Outside Pages the workspace keeps its usual chronological undo.
- The session retains up to 30 groups of edits across pages. Consecutive changes to the same field less than 700 ms apart are grouped. A reload clears this history. An undo that would overwrite a changed or moved field clears the affected page history and shows a notice.
- Page titles wrap. On narrow screens swipe the toolbar sideways to reach more actions.
- Contents jumps leave room for the sticky toolbar. Link and flashcard forms open near the toolbar without moving the reading position.

## Text and zoom

Settings → Appearance → Text controls the default page font size. The initial size is 18 px. Existing page font preferences remain the default. Choose a size in the page toolbar to override it for one page, or choose Default to follow the workspace again. Zoom adjusts the editor view independently.

## Verification

Run `node --test tests/page-history.test.mjs`. With a local server at http://localhost:5412 and Playwright Chromium installed, run `node scripts/e2e-pages-reliability.mjs`. Set CHROMIUM_PATH to use a system Chromium. The script uses isolated guest contexts at 1280, 390 and 320 px. It checks two-page history and font choices on desktop, then tests title wrapping, Insert bounds, heading navigation and scroll stability at all widths.

## Phase 2 · Writing

- Type `/` in an empty paragraph or choose Insert. Search by name or keyword, move through results with the arrow keys, then press Enter. Escape returns to the document. Type `//` for a literal slash. Slashes within a sentence remain ordinary text.
- Select a passage for quick access to bold, italic, underline, links and flashcards. Saving a flashcard places the caret after the selected text.
- Focus mode hides the header tools and formatting controls while keeping Insert and Exit focus mode. The toolbar returns when you exit. This choice lasts for the open editor.
- The word count uses whitespace-separated words in the page body, including headings. Estimated reading time assumes 220 words per minute. Languages without spaces can be undercounted.

Run `node scripts/e2e-pages-writing.mjs` using the same local setup as the reliability suite. Use PAGES_TEST_FLASHCARDS=true with scripts/e2e-pages.mjs to exercise the return from Study Desk.
