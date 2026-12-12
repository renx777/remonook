# Pages

A document lives in the note tree. The title and Markdown body have separate bullet identities. Keep the editor, search, links and study sources connected to those identities.

| Phase | Change and case | Evidence |
| --- | --- | --- |
| 1 · Reliability | Undo and redo for title and body stay within the active page. Forms preserve scroll position, headings clear the toolbar and long titles wrap. A page may override the workspace default of 18 px. Zoom changes the view. | [PR 204](https://github.com/renx777/remonook/pull/204) · [staging run](https://github.com/renx777/remonook/actions/runs/48941316208) |
| 2 · Writing | Search Insert with a slash on an empty line. Select text for quick formatting or flashcards. Saving a card collapses the selection to prevent accidental replacement. Focus mode, word count and reading time added. | [PR 205](https://github.com/renx777/remonook/pull/205) · [staging run](https://github.com/renx777/remonook/actions/runs/48946354820) |

[Editor contract and test commands](https://github.com/renx777/remonook/blob/adbcf62/docs/PAGES.md). Guest Chromium covered desktop and mobile widths. Check two-page undo, selection, source return and long pages on actual devices. Session history is bounded. Reading time is approximate. Phase 3 is assigned to opus/pages for advanced editing. Confirm the actual claim in the [Agent desk](../../../harness/ADOPTION.md).
