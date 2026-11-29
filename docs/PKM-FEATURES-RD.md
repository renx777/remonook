# R&D: PKM features worth adding next

November 2026. Status: research list. Nothing here is built unless marked.

## What RemoNook already has

The core PKM loop is covered. The list below only proposes **gaps**.

- **Outlining and connections:**
  - outliner with links, backlinks, unlinked mentions and aliases;
  - mirrors (block reuse), tags with styles, and pinned/system tags;
  - Traits with recipes, Collections (grid, list, table), Smart Collections and lookups.
- **Structure and history:**
  - note templates with variables;
  - journal days (`#today`, the Calendar day page);
  - note history, and Markdown/OPML import and export.
- **Study, reading and capture:**
  - Study Desk with FSRS, MCQs, voice review and image occlusion;
  - Bookshelf with a PDF/EPUB reader, and bookmarks with a web reader and article capture;
  - Inbox.
- **Planning:** Tasks, Calendar, reminders, weekly review, citations, Dashboard, focus timer, habits.
- **Visual:** Canvas and mindmaps.
- **AI and devices:**
  - search by meaning, related notes, AI Assist, cloud and local MCP;
  - workspaces (device-only and folder), local sync, Android/desktop/iPad apps.

## How the tools compare (late 2026)

- **Tana:** supertags turn a tag into a type with fields; AI autofill and AI commands fill fields from the note. ([Tana supertags](https://tana.inc/docs/supertags), [fields](https://www.tana.inc/docs/fields), [AI command nodes](https://outliner.tana.inc/docs/ai-command-nodes))
- **Capacities:** typed objects with properties and views; daily notes as the capture point. ([Capacities vs Logseq](https://capacities.io/compare/logseq))
- **Heptabase:** cards on whiteboards next to highlighted PDFs and video transcripts; journals; an MCP server added in 2026. ([Heptabase review](https://whataidoineed.com/tool/heptabase), [Logseq vs Heptabase](https://dexi.net/compare/logseq-vs-heptabase))
- **Logseq (DB version):** tags with properties, table views, queries, whiteboards, an MCP server. ([Capacities vs Logseq](https://capacities.io/compare/logseq))
- **Obsidian:** Bases (filter, group and sort notes by fields); Readwise brings in Kindle and other highlights. ([Readwise plugin](https://github.com/readwiseio/obsidian-readwise))
- **Reflect:** encrypted networked notes with AI. ([PKM apps compared](https://capacities.io/personal-knowledge-management-apps))
- **Market commentary:** cross-platform is now expected, and solo-first tools are no longer penalised for skipping real-time collaboration. AI quality is uneven. ([2026 roundup](https://thesunrisedigest.com/focus/best-pkm-apps-2026/))

## The list

### Tier 1: high value, builds on what exists

| # | Feature | What it is | Why | Effort |
|---|---|---|---|---|
| 1 | **Math (LaTeX)** | `$…$` inline and `$$…$$` blocks rendered with KaTeX, in notes, flashcards and MCQs; works offline | Essential for students and the study features; none today | Small |
| 2 | **Tag recipes ("supertags")** | Attach a Trait recipe to a tag: typing `#book` on any bullet adds Author, Status, Rating, Cover, and every `#book` bullet anywhere becomes one collection | Tana and Capacities' central idea, built from Traits, recipes and Smart Collections RemoNook already has | Medium |
| 3 | **Ask your notes** | Chat that answers from your own notes, citing the bullets it used (click to jump); runs on the on-device meaning index plus AI Assist or your own key | The most-requested AI feature in PKM (Reflect, Mem, Tana); the index already exists | Medium |
| 4 | **Highlights import and daily review** | Import Kindle `My Clippings.txt`, Apple Books, Readwise CSV or API (your key), with book/source links; a short daily review resurfaces a few highlights to keep, annotate or turn into a flashcard | Readwise's core loop; already priority 1 in the Nov 15 research and still unbuilt | Medium |
| 5 | **Live query blocks** | Embed a saved search or Smart Collection inside any note (e.g. "open tasks tagged #thesis"), updating live | Obsidian Bases / Logseq queries; makes project pages self-updating | Medium |
| 6 | **Better daily notes** | "Today" opens the journal day with your chosen template applied; "On this day" shows notes from past years; optional prompts | Daily notes are the default capture flow in Capacities, Logseq, Reflect | Small |

### Tier 2: valuable, more work or new plumbing

| # | Feature | What it is | Notes | Effort |
|---|---|---|---|---|
| 7 | **Web clipper extension** | Chrome/Firefox/Edge extension: save a page, selection or highlight to Inbox with its source; uses your sign-in | Article capture exists server-side; the extension is missing | Medium |
| 8 | **AI fill for any Trait** | "Fill Traits" with AI from the title and children, for any recipe (not just lookups), reviewed before saving | Tana autofill; reuses the review screen from lookups | Small–medium |
| 9 | **Voice and meeting notes** | Record audio, transcribe (on-device where possible), summarise into bullets with timestamps | Dictation exists; this adds long recordings and summaries | Medium |
| 10 | **Local graph** | A small graph of the current note's links, backlinks and tags (2 hops), not a global hairball | The Nov 15 research rightly avoided a global graph; a local one helps "where is this used" | Medium |
| 11 | **DOI/ISBN to citation** | Paste a DOI or ISBN to create a full citation (Crossref, Open Library); export BibTeX | Citations exist; this removes typing | Small |
| 12 | **Share a page** | Read-only public link to one branch, revocable; optional password | Needs a Worker route and owner approval for backend work | Medium–large |
| 13 | **Email to Inbox** | A private address; forwarded emails land in Inbox with attachments | Needs Cloudflare Email Routing and a Worker (backend approval) | Medium |

### Tier 3: later or only on demand

| # | Feature | Notes |
|---|---|---|
| 14 | **End-to-end encryption option** | Strong privacy (Reflect), but the server could no longer run MCP, AI or search for that workspace. A device-only workspace already gives most of this. |
| 15 | **Automations** | "When `#idea` is added, file into Ideas"; "when a link lands in Inbox, draft a summary". Pairs with the AI actions R&D (docs/AI-LOCAL-AND-ACTIONS-RD.md). |
| 16 | **Shared workspaces** | Real-time collaboration. Large, and not expected of solo PKM tools in 2026. |
| 17 | **Plugin API** | Community extensions. Only once the core settles; built-in sources (as with lookups) cover most needs. |

## Not recommended

These would duplicate what exists or add complexity without enough value:
- a global graph view;
- a second task or calendar system;
- a separate database/object model alongside Traits;
- automatic paid AI on every note.

## Suggested order

1. Math (1) and better daily notes (6): small, visible, daily use.
2. Tag recipes (2), then live query blocks (5): structure that compounds.
3. Highlights import and review (4), then the web clipper (7): reading and capture.
4. Ask your notes (3) and AI fill (8), after the owner chooses AI providers (still open in docs/AI-LOCAL-AND-ACTIONS-RD.md).
