# RemoNook design philosophy

**A quiet nook that moves at the speed of thought.** Calm by default, fast when you reach for it. Notes stay the centre; planning, study and reading are ways of looking at the same notes, not separate databases with their own chrome.

The mockups and the reasoning are on the design canvas "RemoNook planning UX review" (row 0, Design philosophy and Visual language).

## Six principles

| # | Principle | Rule | Learned from |
|---|-----------|------|--------------|
| 1 | **Content first, chrome on demand.** Show the words; controls appear on the row you hover or focus. No taglines or instructions in the interface. | A screen's first item sits above the fold on a phone. | Things 3, Bear, iA Writer |
| 2 | **One keystroke away.** Every frequent action has a key, shown beside it. Mouse and touch lose nothing. | Triage a capture without leaving the keyboard. | Linear, Superhuman, Raycast |
| 3 | **Speak human time.** "Today", "Tomorrow 18:00", "2 days late". Type dates the way you say them and see them parsed as you type. | No ISO dates in the interface. | Fantastical, Things 3, Todoist |
| 4 | **One day, one timeline.** Tasks, time blocks and reminders share a single day; loose tasks wait in a tray. | Calendar never shows two lists for one day. | Amie, Notion Calendar, Structured, Sunsama |
| 5 | **Say what a view is.** Collections and searches describe themselves in a sentence whose parts you can click. | Every filtered view states its scope. | Obsidian Bases, Notion, Readwise Reader |
| 6 | **Forgiving and alive.** Act first, undo after. Things move to where they went. | No confirmation dialog for a reversible action. | Superhuman, Things 3, Arc |

## Visual language (`src/design-tokens.css`)

- **Workspace themes** live in `src/workspace-themes.css`. The appearance picker previews the actual navigation rail, writing surface, ink and accents. Follow device switches between Daybook and Night Desk as the system appearance changes.
- **Surface hierarchy** distinguishes navigation, canvas and raised cards. Notes and Dashboard use the workspace background. Dashboard widgets use the panel surface and a single thin border. Calendar separates the agenda rail, Study Desk draws attention to the review area, and Bookshelf gives prominence to covers. Editorial headings and card shapes vary across themes while the user's reading font and size stay independent.
- **Section accents** distinguish writing, planning, recall and library actions. Use the current section accent for selection and focus. Use the semantic tokens below for status.
- **Meaning-only colour:** amber `--deadline*` for overdue and deadlines, violet `--reminder*` for reminders, green `--done` only for completion. Each also differs in lightness, so they stay distinct without colour vision. Dark themes get their own values for these tokens.
- **Type:** page titles use Newsreader (bundled, works offline) through `--title-font`; the interface uses its own sans stack (with bundled Inter Variable for Sans headings). Notes, Pages and study text use the reading font chosen in Appearance, grouped into Sans-serif (Sans, Rounded, Carlito, Inter, IBM Plex Sans, Source Sans 3, Atkinson Hyperlegible Next), Serif (Serif, Literata, Newsreader, Source Serif 4, EB Garamond, Lora), and Writing & Mono (iA Writer Quattro, JetBrains Mono, Mono). The reading preview uses the selected size. Rows are 14–15 px, meta 12 px.
- **Shape:** 4 px grid; radii 8 (controls), 12 (panels), 20 (sheets); hairlines, with shadows only on floating things; 44 px touch targets.
- **Motion:** hover/focus 120 ms; popovers 180 ms; completing a task checks, fades and slides away in about 450 ms; the toast stays 6 s. `prefers-reduced-motion` uses fades only.

## Shared pieces

- `UndoToast` (`src/UndoToast.tsx`): one toast with Undo (button or <kbd>Z</kbd> outside text fields). Used by Inbox and Tasks.
- `natural-date.mjs`: `parseQuickTask` reads day, time, ranges, durations, deadlines (`due fri`), repeats (`every week`), priority (`!high`) and keeps `#tags` in the title; `relativeDay` and `deadlineLabel` print human dates.
- `.rn-chip` (`is-time`, `is-deadline`, `is-high`, `is-reminder`) and `.rn-parse` show parsed parts.

## Theming (themes, accent and Appearance options)

Follow device displays the current automatic choice. The three light and six dark previews use the current reading font, theme surfaces and the chosen accent resolved for each background. An invalid custom hex entry keeps the previous saved colour and shows guidance.

**Tokens.** Each theme in `src/workspace-themes.css` sets:

- `--bg` (page), `--panel` (raised: cards, pop-ups, menus, dialogs), `--sidebar`, `--text` and `--muted`;
- the four area colours: `--writing`, `--planning`, `--recall` and `--archive`.

Shared tokens in `src/design-tokens.css`:

| Token | Meaning |
| --- | --- |
| `--accent` / `--soft` | The chosen accent and its light tint. With "Theme default", each area's colour. |
| `--action-bg` / `--action-ink` | Primary buttons: the accent by default, the text colour with the Ink button style. |
| `--focus-ring` | Focus outlines; follows the accent. |
| `--reminder*`, `--deadline*`, `--done`, `--danger`, `--danger-ink` | Meaning colours, with dark steps. |
| `--tag-gray` … `--tag-red` | Tag and table option palette. Stored as names, drawn with dark steps. |

**Rules:**

- **Raised surfaces** use `--panel`; the page uses `--bg`. Inputs may use `--bg` for an inset look.
- **A primary button** uses `--action-bg` with `--action-ink`. Never hard-code the text colour or the accent for one.
- **Dark-only styles** use `.app[data-mode="dark"]`; `main.tsx` sets it from `workspaceThemes[].mode`. Never list theme
  names, and never use `prefers-color-scheme` inside `.app`. It stays only in standalone windows (quick capture, study
  widget, sign-in), which don't have the app theme.
- **Text selection, the caret, native checkboxes and radios, and focus rings** take the accent automatically.
- **Page titles** use `--title-font`.
- **Reading text** (articles, the reader's own Serif option) and reader highlight colours are not themed. They follow
  the reader's own page theme.

**Settings → Appearance.** New options are `preferences.appearance` keys. Any string is accepted, and older clients
ignore unknown ones.

| Option | Key | Effect |
| --- | --- | --- |
| Theme | `theme` | Fifteen themes (6 light, 9 dark), or follow the device. |
| Accent | `accent`, `accentCustom` | Six presets, Theme default or **Custom**. A custom colour is stepped darker on light pages and lighter on dark pages until it reaches 4.5:1 (`src/color-contrast.ts`); "Adjusted for readability" says so. |
| Area colours | `areaColors` (`on`/`off`) | With Theme default, each area keeps its colour, or one colour is used everywhere. |
| Font, reading size | `font`, `size` | The reading face and size. |
| Page titles | `headings` (`serif`/`sans`) | Overrides `--title-font`. |
| Density | `density` (`comfortable`/`compact`) | Tighter outline line height, sidebar, task rows, cards, Calendar and dialogs (`src/appearance-options.css`). |
| Main buttons | `buttons` (`accent`/`ink`) | Sets `--action-bg`. |
| Contrast | `contrast` (`standard`/`high`) | Secondary text reaches at least 4.5:1, lines are stronger and focus rings wider. |

**Checks:** `tests/appearance.test.mjs` (contrast maths, 200 random colours across all fifteen themes, ID uniqueness, font resolution) and
`scripts/e2e-appearance.mjs` (every option, light and dark, persists across a reload).

## Where it is applied (web)

- **Inbox:** the title and a key legend instead of the eyebrow and tagline. One row per capture, with File / Link / Make task / Schedule / Open on the focused row. <kbd>J</kbd>/<kbd>K</kbd> move; <kbd>F</kbd> <kbd>L</kbd> <kbd>T</kbd> <kbd>S</kbd> <kbd>O</kbd> act. Results go to the Undo toast. On a phone, tapping a capture shows its four actions.
- **Tasks:** the view name is the page title, with a count and planned time. Quick add parses as you type ("Call mom tomorrow 6pm #home"); in Today an undated task lands on today. Rows are compact with chips for time blocks, deadlines and High priority, and relative dates. Row actions appear on hover. Completion animates and shows Undo.
- **Plan:** opens with one "Type when" line ("today 9am for 90m high", "due fri", "every week"), quick picks (Today, Tomorrow, This weekend, Next week, Someday), the core fields, and "More" for status and effort.
- **Calendar:** Day · Month · Stats. The Day page keeps one plan list (tasks, time blocks and reminders) and a check-in row; stats live in the Stats view, one card per tracker, never in pop-up windows (docs/CALENDAR.md). Timeline is the default day layout. Untimed tasks wait in an "Anytime" tray with **Time it**, which books the next free slot. Task blocks use the planning accent; reminders are violet with a bell (also in the agenda).
- **Collections:** a scope sentence ("12 results from the whole workspace where Author is not empty") whose parts open Configure or Filter.
- **Connections:** the summary says how many backlinks there are and offers unlinked mentions.

## Consistency pass (canvas row 5)

**Six text styles**, defined as `--fs-*` tokens in `src/design-tokens.css`:

| Style | Font and size |
|---|---|
| Display | Newsreader 600; 28 phone / 32 desktop; one per page |
| Title | Inter 600 15 |
| Body | 16 phone / 15 desktop |
| Meta | 13 |
| Label | 11 caps |
| Number | 22 tabular |

**Controls:** 36 px; tabs and segments 30 px.

**Page header** (`.rn-head`): title + count, then at most three icons (search, filter, add), then slim tabs (`.rn-tabs`).
- Filters and sort open a `Sheet` (`src/Sheet.tsx`): a bottom sheet on phones and a popover on desktop. An active filter shows as a removable chip.
- Secondary actions go in ⋯. On phones, the Outline toggle and Undo/Redo are in the ⋯ menu. No taglines and no help text.

**Applied:**
- **Tasks:** "Today ▾" view menu with Google Tasks; filter sheet; search icon.
- **Calendar:** short date and week strip on phones; compact Home/Office/Leave.
- **Study Desk:** stats strip; folder boxes showing the spines of their decks; one-line deck footer. Notebook covers are unchanged.
- **Dashboard:** date label, greeting, Edit and +.
- **Bookshelf:** format and sort in a sheet.
- **Bookmarks:** sort and tags in a sheet.
- **Canvas and Mindmaps:** plain titles.
- **Empty states:** one style everywhere.

## Dialogs (November 2026)

One look for every confirm and action dialog (`src/design-tokens.css`, "Dialogs"):
- **Text:** title 17px semibold; message 14px.
- **Buttons:** 36px tall at 14px. Cancel is quiet; primary is filled with the text colour; destructive is filled `--danger` (one red everywhere).
- **Phones:** the two choices sit side by side at equal width.
- **Labels:** short, e.g. "Empty Trash", "Disconnect", "Delete".
- **`confirmAction()`** (`src/confirm-action.ts`) replaces `window.confirm`. It uses the same look, resolves true or false, and puts focus on Cancel for destructive choices so Enter never deletes by accident. Used for: disconnecting AI apps and Google Tasks, ending a break early, deleting a canvas, new local MCP token, unpairing a device.
- **Feature dialogs** with their own button rows (Bookmarks, Workspaces, Study Desk library, tag removal) take the same sizes and red.

