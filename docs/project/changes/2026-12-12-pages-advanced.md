# 2026-12-12-pages-advanced

## Scope
Pages Phase 3, roster assignment `2026-12-12-pages-advanced` for opus/pages (harness/assignments.json):
- **Work:** callouts, alignment, indentation, block movement, the table bar and image layout.
- **Branch:** feature/pages-advanced, from main 56206836dfb52d1533eb5b462242bde69a904005, in a separate worktree.
- **Process:** the owner asked for this work to go ahead while the harness is completed. Nothing is deployed.

## Cases
- **Writers** want to align or indent a paragraph, highlight a note, tip or warning, reorder sections without
  cut-and-paste, edit tables beyond insert, and size and place images.
- **Stored text** must remain Markdown that other tools render:
  - Export, import and AI apps (`read_page`) must see the same content.
  - Older pages must save unchanged.
- **Imported GitHub alerts:** before this change, `> [!NOTE]` was escaped to `\[!NOTE\]` on the first edit, which
  corrupted it.
- **Undo, sync and flashcards:**
  - Each action is one undo step.
  - A move concurrent with an edit on another device keeps both changes.
  - Flashcard sources still resolve after moves and layout changes.
- **Touch:** on phones the handle follows the caret's block, and the bars wrap with no sideways scroll.
- **Follow-up pass (same day):**
  - Tables can now set column alignment; GFM stores it, and it was already preserved.
  - Images get an alt text editor.
  - Fixed an upstream serializer bug: alt text containing an unbalanced `]` turned the image into plain text plus a
    link on the next load.

## Decision
- **Callouts** use GitHub alert syntax, through a custom Markdown tokenizer and node.
- **Alignment and indent** are attributes on paragraphs and headings. They're stored as a
  `<div align data-indent>` wrapper, which GitHub renders.
- **Images:** a sized or placed image is stored as `<img width data-align>`. An unchanged image stays `![alt](src)`.
- **Block moves** are one ProseMirror transaction; no new dependency, using keys, a handle or a drag. The handle
  also responds to touch.
- **New files and dependencies:**
  - Nodes, tokenizers and commands are in `src/page-blocks.ts`; the bars and handle are in
    `src/PageBlockTools.tsx`.
  - `@tiptap/extension-paragraph` and `@tiptap/extension-heading` (3.31.4) are now declared in `package.json`.
    They were already installed and locked as StarterKit dependencies, so nothing new is downloaded.
  - Integration should know that these files and `package.json` are outside the roster paths.
- **Editor sync fix:** the editor now syncs from the stored body whenever the body changes.
  - The old check compared against the rendered `body.text`, which can lag while the view renders lazily.
  - So an undo back to the last rendered text, for example right after a block move or a fast edit, left the editor
    showing the newer text.
- **Toolbar:** alignment, indent and move live in one compact Block menu, so the toolbar keeps its rows.
- **Column alignment** is one transaction that sets the cell `align` attribute on every cell in the column, so it's
  one undo step. The table serializer writes it as GFM markers.
- **Image alt text:**
  - Edited inline from the image bar, trimmed and capped at 300 characters.
  - Plain images escape `[`/`]` in alt text and `"` in titles, so they reparse exactly.
  - Older pages' plain images write the same output as before.
- **Selection bubble:** the text selection bubble no longer appears for a selected image.
- **Compatibility and rollback:**
  - No schema or sync protocol change. Bodies stay Markdown strings in the body bullet.
  - Older app versions show the new syntax as quotes and raw HTML text rather than losing it.
  - To roll back, revert the branch. Stored callouts and wrappers stay readable Markdown.

## Verification
- **Unit:** `node --test tests/pages.test.mjs` passes 12 of 12. The follow-up pass added:
  - column alignment markers and one-step undo;
  - alt text with brackets, backslashes and quoted titles reparsing as the same image.
  - Round-trip of every block, with an idempotent second save.
  - Older-page output identical to the previous extension set.
  - Commands: alignment, the indent cap, callout type and removal, image layout refusing unknown widths, block moves
    including drag targets.
  - Tab in paragraphs, lists and the last level.
  - Flashcard anchors in callouts and table cells after moves and layout changes.
  - A concurrent move plus edit converges with the edit kept.
- **Browser:** `scripts/e2e-pages.mjs`, desktop 1280 and phone 390 touch, with flashcards, formatting and long-page
  options on.
  - Alignment and indent by button and Tab.
  - Moves by button, shortcut and handle keys, a mouse drag on desktop, and a real touch drag on the phone (Chromium
    touch events).
  - Column alignment that survives reload, and alt text editing.
  - One undo per move.
  - Callout from `/` and a type change; the table bar; image width and placement.
  - Reload persistence and no sideways scroll.
- **Regressions:** `e2e-pages-reliability` and `e2e-pages-writing` pass at 1280, 390 and 320. `npx tsc --noEmit`,
  `npm test` (1073/1073) and `npm run build` pass.
- **Not tested:** physical iPad/Android touch drag, screen readers, signed-in sync between two real devices.

## Follow-up
- **Integration:** review the out-of-roster paths (`src/page-blocks.ts`, `src/PageBlockTools.tsx`, `package.json`)
  and the editor sync fix, then merge with the next coordinated staging build.
- **Device checks:** drag on iPad and Android, plus a VoiceOver/TalkBack pass on the handle and bars.
- **Later:** merged cells, which GFM can't store, and a visible caption under images (today the alt text is the
  caption).

## Dashboard
Pending. The RemoNook connector in this session returns only counts, not bullet text or IDs, so the Agent desk
can't be read or written reliably.
- **Drafted:** ACK, CLAIM (base 5620683, checked with `node scripts/agents.mjs desk-draft`), CHECKPOINT and HANDOFF.
- **Retry:** once the desk is readable, or the owner pastes the thread with bullet IDs.
