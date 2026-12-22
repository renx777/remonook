# 2026-12-22-daily-read-one-page

## Scope
Extend the existing `Daily reading` Dashboard widget (`kind: 'reading'`) on branch `feature/daily-read-one-page` (branched from `integration/pinboard-staging-dec22` `76f6f94`) with optional **One page a day** mode and **Auto-skip foreword, intro & contents** for PDFs. Full-book reading from Bookshelf is unchanged. Local changes only.

## Cases
1. User wants the Daily reading widget to restrict reading to exactly **one page per calendar day** (unlocking the next unread page tomorrow, keeping today's read page open for review on the same day).
2. User wants PDFs to automatically skip front matter (cover, copyright, table of contents, foreword, preface, introduction, dedication, acknowledgements) and start at main content, with a quick override if detection picks the wrong page.
3. User must be able to highlight, change text colours, add comments/thoughts, take PDF region screenshots, zoom/fit, use side-by-side Book notes, and Undo/Redo on the open daily page **exactly** as in the full book reader from Bookshelf.
4. Existing `Daily reading` widgets without `onePagePerDay` must keep their exact current behavior.

## Decision
- Extended `Daily reading` instead of creating a duplicate widget; all new settings live as optional fields on `widget.settings` (`onePagePerDay`, `autoSkipFrontMatter`, `startUnits`, `startLabels`), strictly validated in `src/dashboard.mjs`.
- Added pure helper module `src/daily-reading.mjs`:
  - `detectStartUnitFromOutline(chapters, totalUnits)` skips front-matter outline entries and prefers `Chapter 1` / `Part I` / `1. ...` (or first remaining non-container section).
  - `looksLikeFrontMatterPage` and `detectStartUnitFromPages` provide a fallback text scan of the first 35 pages when a PDF has no outline.
  - `dailyReadState(doc, book, today, startUnit)` picks today's single allowed page, marks `doneToday` when read today (holding the next unread page until tomorrow), and computes progress relative to the main-content start page.
- Added `detectPdfMainStart(pdf, signal)` in `src/pdf-navigation.ts`.
- Updated `src/ReadingWidget.tsx` to detect PDF start page once per book (silently falling back to page 1 if not cached locally), cache it in widget settings, show `"Starts p. N (label) · Change"` with an inline override form, and launch `onRead(book.hash, daily.dailyUnit, undefined, { dailyOnly: true })`.
- Updated `src/Dashboard.tsx` (`WidgetSettings`) with **One page a day** and **Auto-skip foreword, intro & contents (PDF)** checkboxes.
- Updated `src/main.tsx` (`openReader`, `readerOpenHandler`, `readerTarget`, `ReaderBoundary` key) to pass optional `dailyOnly?: boolean`.
- Updated `src/PdfDocument.tsx` with optional `onlyUnit?: number` so locked daily mode renders only that single PDF page (no scrolling past it).
- Updated `src/BookReader.tsx` for `dailyOnly` mode:
  - Locks navigation (hides Prev/Next, page jump, PDF search/contents sidebar, touch swipe turns, `ArrowLeft`/`ArrowRight` turns, EPUB passage nav, and cross-page highlight jumps; prevents overwriting full-book `readerLocation`).
  - Adds a calm `Daily · Page N / total` badge and a prominent toolbar **`Mark as read`** / **`Done today`** button.
  - Preserves **100%** of formatting/annotation tools (highlights, text colours, comments, AI explain, copy, search selection, screenshot capture, editable Book notes side pane, zoom/fit/font controls).
- Added minimal styles in `src/reader.css` and `src/dashboard.css`.
- No sync schema breaking changes; rollback is reverting this branch/commit.

## Verification
- **Unit tests (Node `v22.23.5`):** `node scripts/prepare-tests.mjs && node --test tests/daily-reading.test.mjs tests/reading.test.mjs tests/reader-interaction.test.mjs tests/reader-notes.test.mjs tests/pdf-navigation.test.mjs tests/dashboard.test.mjs tests/dashboard-app.test.mjs tests/dashboard-phase5.test.mjs` — **39/39 passed** (`6/6` new in `tests/daily-reading.test.mjs`).
- **Build & typecheck:** `npm run build` passed (`Offline app shell generated: 83ff57a1d010`).
- **Project log check:** `node scripts/check-project-log.mjs origin/main` passed (`91` changed paths).
- **Bug caught & fixed during live Chrome check:** `src/ReadingWidget.tsx` initially called `loaded.destroy()` on `PDFDocumentProxy`, which throws `TypeError: destroy is not a function` in `pdfjs-dist` v5+. Fixed to call `task?.destroy?.()` on the loading task in both cleanup sites.
- **Headless Chrome (`1440×900`, Guest mode on local `dist/` with synthetic 6-page PDF: Cover → Copyright → TOC → Foreword → Chapter 1 → Chapter 2):** `0` page errors.
  - Enabled **One page a day** in `Customize Daily reading` (`Auto-skip foreword, intro & contents (PDF)` defaulted on).
  - Auto-detection skipped pages 1–4 and showed: `Today · Page 5`, `Starts p. 5 (Chapter 1: Deep Focus) Change`, `Read today’s page →`.
  - Opened locked `BookReader`: rendered **only 1 PDF slot** (`Page 5`), hidden pagination (`0`) and search/contents jump button (`0`), displayed `Daily · Page 5 / 6` and `Mark as read`, and kept all formatting/annotation controls (`Highlight`, colour picker, `Book notes`, screenshot capture, zoom/fit).
  - Marked page read → button changed to `Done today`; closing reader showed `Done today · Page 6 tomorrow`, progress bar at `1/2` (50%), and `Review today’s page →`.
  - Visually inspected screenshots `dr-01` through `dr-04`.
- **Not tested:** PDFs with embedded outline trees in Chrome (outline logic covered by unit tests), EPUB daily-only mode in Chrome, signed-in cloud-cached PDFs, and mobile viewport.

## Follow-up
- EPUB front-matter detection is not yet implemented (PDF only for auto-skip; EPUB still respects `One page a day` passage locking).
- Test with real multi-chapter PDFs on staging after pushing.
- Push to staging / open PR only when requested.

## Dashboard
Pending — no authenticated RemoNook test-account connector is available in this environment. Mirror under `RemoNook Development → Change log` with ID `2026-12-22-daily-read-one-page` once connected.
