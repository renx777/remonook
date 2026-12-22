# Pages

A document lives in the note tree. The title and Markdown body have separate bullet identities. Keep the editor, search, links and study sources connected to those identities.

| Phase | Change and case | Evidence |
| --- | --- | --- |
| 1 · Reliability | Undo and redo for title and body stay within the active page. Forms preserve scroll position, headings clear the toolbar and long titles wrap. A page may override the workspace default of 18 px. Zoom changes the view. | [PR 204](https://github.com/renx777/remonook/pull/204) · [staging run](https://github.com/renx777/remonook/actions/runs/48941316208) |
| 2 · Writing | Search Insert with a slash on an empty line. Select text for quick formatting or flashcards. Saving a card collapses the selection to prevent accidental replacement. Focus mode, word count and reading time added. | [PR 205](https://github.com/renx777/remonook/pull/205) · [staging run](https://github.com/renx777/remonook/actions/runs/48946354820) |
| 3 · Advanced blocks | Callouts (GitHub alerts), alignment, indentation, movable blocks (handle, keys, touch), a table bar and image layout. All stay readable Markdown, one undo each, and survive sync and flashcards. | [Change record](../changes/2026-12-12-pages-advanced.md) · [Editor contract](../../PAGES.md#phase-3--advanced-blocks) |
| Markdown syntax | Type or paste Markdown: links, highlight, underline, callouts and tables join the existing shortcuts. Rich paste is unchanged and other text pastes literally. Task items sit beside their checkboxes. | [Change record](../changes/2026-12-22-pages-markdown.md) · [Editor contract](../../PAGES.md#markdown-syntax) |

[Editor contract and test commands](https://github.com/renx777/remonook/blob/adbcf62/docs/PAGES.md). Guest Chromium covered desktop and mobile widths. Check two-page undo, selection, source return and long pages on actual devices. Session history is bounded. Reading time is approximate. Phase 3 was built by opus/pages on feature/pages-advanced. The Agent desk entries are still pending (see the change record).
