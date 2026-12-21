# Pages editor

## Finding a page

Open Library → Pages in the sidebar. On a phone, swipe right from the left margin to open navigation or tap the sidebar button. Swipe left in the drawer to dismiss it. The gesture leaves editable text, horizontally scrolling content and two-finger view switching alone.

The directory lists original pages in this workspace by latest title or body edit. Search titles, ancestor paths and body text, or use the star filter. A page belongs to Notes and appears here automatically. New page in the directory starts at the Notes root. Use New child page in an existing note to keep the document under that note.

The file icon identifies Pages. Use the sort control for recent edits or alphabetical order. Search result previews include the matching text where available. Press Enter in search to open the first result.

Outline titles have no gallery, video, music or collection layout indicators. Open a collection through the bullet. Expand a music gallery to play a track.

Run `node scripts/e2e-page-directory.mjs` alongside the editor suites below.

## Writing and navigation

- While a page is open, Undo and Redo apply to that page’s title and body. The editor toolbar, app toolbar, menu and keyboard use the same history. Outside Pages the workspace keeps its usual chronological undo.
- The session retains up to 30 groups of edits across pages. Consecutive changes to the same field less than 700 ms apart are grouped. A reload clears this history. An undo that would overwrite a changed or moved field clears the affected page history and shows a notice.
- Page titles wrap. On narrow screens swipe the toolbar sideways or select Show all formatting tools. Insert is beside Focus mode. Undo and Redo are beside zoom. Select text to enable the flashcard action.
- Contents jumps leave room for the sticky toolbar. Link and flashcard forms open near the toolbar without moving the reading position.

## Text and zoom

Settings → Appearance → Text controls the default page font size. The initial size is 18 px. Existing page font preferences remain the default. Choose a size in the page toolbar to override it for one page, or choose Default to follow the workspace again. Zoom adjusts the editor view independently.

## Verification

Run `node --test tests/page-history.test.mjs`. With a local server at http://localhost:5412 and Playwright Chromium installed, run `node scripts/e2e-pages-reliability.mjs`. Set CHROMIUM_PATH to use a system Chromium. The script uses isolated guest contexts at 1280, 390 and 320 px. It checks two-page history and font choices on desktop, then tests title wrapping, Insert bounds, heading navigation and scroll stability at all widths.

## Phase 2 · Writing

- Type `/` in an empty paragraph or choose Insert. Search by name or keyword, move through results with the arrow keys, then press Enter. Escape returns to the document. Type `//` for a literal slash. Slashes within a sentence remain ordinary text.
- Select a passage for quick access to bold, italic, underline, links and flashcards. Saving a flashcard places the caret after the selected text.
- Focus mode hides the header tools and formatting controls while keeping Insert and Exit focus mode. The toolbar returns when you exit. This choice lasts for the open editor.
- The word count includes headings and uses the browser’s word segmentation where available. Older browsers use a whitespace estimate that may undercount languages without spaces. Estimated reading time assumes 220 words per minute.

Run `node scripts/e2e-pages-writing.mjs` using the same local setup as the reliability suite. Use PAGES_TEST_FLASHCARDS=true with scripts/e2e-pages.mjs to exercise the return from Study Desk.

## Phase 3 · Advanced blocks

Markdown stays the stored form, and every block writes syntax other tools can read. Pages without these blocks save
exactly as before.

| Block | How to use it | Stored as |
| --- | --- | --- |
| **Callout** | Insert or `/`, search "note", "tip", "warning" and so on. The callout bar changes the type or removes the callout. | A GitHub alert: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`. A title on the first line moves inside the callout. Unknown types stay ordinary quotes. |
| **Alignment** | Block menu (toolbar) → left, center or right. Shortcuts: Ctrl/⌘+Shift+L, E or R. Works on paragraphs and headings. | A `<div align="center">` (or `"right"`) wrapper with a blank line before and after the text. GitHub renders this centered. Left needs no wrapper. |
| **Indent** | Block menu, or Tab and Shift+Tab in a paragraph or heading, up to three levels. At the third level Tab moves focus on as usual. In lists Tab still nests items, and in tables it moves between cells. | A `data-indent="1–3"` attribute on the same wrapper. |
| **Move blocks** | Drag the handle in the left margin, with a mouse or a finger. On a phone it sits beside the block holding the caret. Or focus the handle and press ↑ or ↓, use Alt+Shift+↑/↓, or use Move up / Move down in the Block menu. | Only the block order changes. |
| **Tables** | Insert → Table. With the caret in a table, the table bar adds or deletes rows and columns, aligns the column left, center or right, toggles the header row, or deletes the table. | GFM tables, as before. Column alignment uses GFM markers (`:---`, `:---:`, `---:`). |
| **Image layout** | Click an image. The image bar sets its width (S, M, L, Full, Auto), its placement (left, center, right) and its alt text, which describes the image for screen readers and serves as its caption (up to 300 characters). | `![alt](src)` while unchanged. Brackets in alt text are escaped, so text like "a ] b" can't break the image. A sized or placed image becomes `<img src alt width="50%" data-align="center">`. |

**Undo and sync:**
- Every block action is one page edit, so one Undo reverses it. Quick successive edits still group within 700 ms.
- The editor now follows the stored body whenever it changes. Previously an undo straight after a fast edit could
  leave the editor showing the newer text.
- Moving a block is a text move in the body's CRDT. An edit made on another device inside a moving block is kept,
  and both devices converge.

**Flashcards:** saved passages anchor on the page's plain text. Alignment, indentation, callouts and moves don't
change that text, so cards still open their source.

**Code:**
- `src/page-blocks.ts`: nodes, Markdown tokenizers and renderers, commands.
- `src/PageBlockTools.tsx`: the context bar and block handle.
- `src/PageEditor.tsx`: wiring and the Block menu.

**Tests:**
- `node --test tests/pages.test.mjs` covers the round-trip of every block, the unchanged save of older pages, the
  commands, Tab, flashcard anchors and a concurrent move-and-edit merge.
- `node scripts/e2e-pages.mjs` covers the Phase 3 steps on desktop and on a 390 px touch phone: callouts, alignment,
  indent, the move button, keys and handle, a mouse drag (desktop) and a touch drag (phone), one undo per move, the
  table bar with column alignment, image layout and alt text, and reload.
