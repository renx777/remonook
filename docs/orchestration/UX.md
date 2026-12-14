# UX proposal on existing surfaces

**Principles:** no new top-level tab, nothing appears until the user opts in, every imported fact links to its source, and personal notes sit next to facts but are never mixed into them. Freshness and coverage are always visible. "Declared as" wording is used for every agent alias.

## Entry points by slice

| Slice | Surface | Existing component | What the user sees |
| --- | --- | --- | --- |
| 1 | **Settings → Connected Projects (preview)**, staging and local builds only | `src/SettingsLayout.tsx` panel list (new gated row and prop); panel rendered beside `SupertagConfig` in `src/main.tsx` | A "Synthetic example" project loaded from fixtures. Tabs: Overview and Attention. A large "Synthetic data" badge. Nothing is saved |
| 1.5 | Inbox tab, context pack | Same panel | Alias picker, filters, copy context pack |
| After ADR decision 10 | Dashboard widget **Connected project** | `src/dashboard.mjs` `widgetCatalog`, `src/Dashboard.tsx` | Compact overview: open items, pending reviews, blockers, freshness. Blocked until dashboard validation is forward-compatible (ADR, decision 10) |
| 2 | Settings → Connected Projects → **Connect GitHub** | Pattern from `src/GoogleTasks.tsx` | Selected-repository install, permission list, connection health, disconnect |
| 3 | Notes: **Create project notes…** (explicit) | `src/note-templates.mjs` `instantiateNoteTemplate`; Traits; Supertags starters | A project root with the suggested sections. Records appear only when promoted |
| 3 | Calendar milestone overlay, tracker charts, journal | `src/CalendarView.tsx`, `src/tracker-stats.mjs`, `src/weekly-review.mjs` | Read-only milestone chips. Counts show "unknown" for days that weren't fetched |
| 4 | Canvas board **Project map** | `src/json-canvas.mjs`, `src/CanvasStudio.tsx` | Agent, task, PR and milestone cards with labelled edges. User moves are preserved |

## Slice 1 panel layout

```
┌ Connected Projects (preview) ─────────────────────────────── [Synthetic data] ┐
│ Example project · adapter REMONOOK/1 (detected 0.75) · fetched 2 min ago      │
│ Coverage: complete for fixtures                                                │
├ Overview ─┬ Attention (5) ──────────────────────────────────────────────────────┤
│ Open issues 1   Open PRs 1   Awaiting takeover 1   Flagged comments 3           │
│ Milestone "M1" 2 of 3 closed (1.5; GitHub counters, 2 of 3 items fetched)       │
│ Recent: #12 HANDOFF writer/demo → reviewer/demo · PR 13 @ 1111111 · 3h          │
│         PR 13 is now at 2222222: head changed, recheck   ↳ open source ↗        │
└─────────────────────────────────────────────────────────────────────────────────┘
```

- **Attention** lists `Warning`s by severity, each with a plain explanation and evidence links. A protocol conflict (for example, a competing claim) is shown separately from malformed text. "Dismiss on this device" arrives with the store in Slice 1.5, and never changes the source.
- **Inbox** (Slice 1.5) has an alias picker built from declared aliases, with filters for kind and recipient. Read state is device-local.
- **Context pack** (Slice 1.5) shows a preview of bounded Markdown (task, declared owner, constraints, exact PR head, open questions, next action, source links) with a Copy button. It never dispatches.

## Project notes (Slice 3)

Suggested root, created only from an explicit action:

```
Connected project · <display name>        Traits: Repository, Adapter, Source (link)
  Overview          #query blocks over the sections below
  Agents            one bullet per promoted alias; Traits: Role, Declared alias, Last report
  Assignments       promoted tasks; Traits: Status, Owner (declared), PR, Head
  PRs & reviews
  Decisions & blockers
  Milestones
  Journal           one child per day; bounded event lines with source links
  Architecture & design   user-owned; link Excalidraw drawings and Pages here
  Artifacts         source links only; no automatic downloads
```

- Imported Traits are visually marked "from GitHub" with a source link. When refresh finds a value the user changed, it offers "GitHub now says X · Keep mine · Use GitHub" and never overwrites silently.
- Smart Collection views on Assignments: a status board grouped by Status, plus a "Needs me" view filtered by `Owner` or the warning Trait.
- Promoting a record links it back to the source. The note gets a `NoteMapping`, and backlinks and mirrors then work as usual.

## States every surface handles

| State | Treatment |
| --- | --- |
| Loading | Skeleton, no layout shift |
| Empty | "No coordination events found. Generic GitHub view is shown." |
| Partial | Banner: "Showing N of M issues. Some resources failed: …" with retry |
| Stale | Last successful fetch time. Amber after 24 hours, configurable |
| Offline | Last-fetched data, labelled "offline" |
| Unsupported protocol | "HARNESS/1 detected, not yet supported. Showing generic GitHub." |
| Revoked or disconnected | Facts cleared. Promoted notes remain, with a note that the source is disconnected |

## Accessibility and layout

Tabs and lists use existing roving-focus patterns from `src/SettingsLayout.tsx`. Warnings are announced through `role="status"`, never `alert`, on refresh. Check widths of 320, 390 and 1280 px, plus themes from `src/workspace-themes.ts`. No heavy work on the editor thread: the reducer runs in under 50 ms for fixtures and is memoized by fact revision.
