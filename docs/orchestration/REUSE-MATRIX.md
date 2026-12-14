# Component reuse matrix

Audited at `main` `d7d86c9`. Paths are repository-relative. **Availability** comes from code gates and feature docs, not from a production check. "Staging-first" means the feature is gated off or documented as not yet released to production. Android, Windows, macOS and iPad are Tauri shells around the same web build (`docs/CALENDAR.md` "Platforms"), so they inherit web availability with their next build. Physical-device parity is unverified.

**Reuse verdicts:** **Direct** means use as-is through its public functions. **Wrap** means call it unchanged from a new module. **Extend** means a small additive change to a shared file, coordinated with its owner. **Gap** means no suitable component exists.

## Coordination core

| Capability | Files and key functions | Tests | Availability | Verdict and notes |
| --- | --- | --- | --- | --- |
| REMONOOK/1 parsing and state | `harness/protocol.mjs`: `parse`, `validateEvent`, `applyEvent`, `assess`, `overlaps`, `inbox`, `nextSteps`, `guardPublication` | `tests/agent-harness.test.mjs` | Pure ESM with no imports; works in Node and the browser | **Wrap.** `assess(item,comments,prs)` takes GitHub REST issue, comment and PR shapes directly. It already flags edited events (`updated_at!==created_at`), non-member authors (`author_association`), wrong threads, stale heads and 24-hour silence. The adapter maps its output into normalized facts and leaves the file unchanged. |
| RN2 desk replay | `harness/desk.mjs`: `desk(markdown,{plan,agent,live,now})`, `roster(plan)`, `deskDraft` | `tests/agent-desk.test.mjs` | Pure apart from `import assignments from './assignments.json' with {type:'json'}` at module load | **Wrap with care.** `desk` already accepts a `plan`. The JSON import attribute must be confirmed in the Vite build before bundling (risk R7). `deskDraft` is write-path tooling and is out of scope. |
| Readiness | `harness/readiness.mjs`: `readiness(report,pulls,local)` | `tests/agent-harness.test.mjs` | Pure | **Extend later (F4).** It hard-codes `asta/integration` and the check names `build-and-test` and `project-log`. A parameterized version belongs to the harness owner. Slice 1 does not need it. |
| Roster | `harness/assignments.json` | `tests/agent-desk.test.mjs` | Repository data | **Direct as data.** For RN2 the plan should come from the project's own pinned roster, not a bundled copy. |
| CLI transport | `scripts/agents.mjs` (`gh api`, `execFile`, `git`) | `tests/agent-harness-cli.test.mjs` | Node only | **Not reusable** in the app. It is the reference for pagination (`per_page=100&page=N`) and the staging-marker comparison. |
| RN2 snapshot source | `src/mcp-tools.mjs`: `readTool(doc,'read_page',{id})` | `tests/mcp.test.mjs`, `tests/mcp-new-tools.test.mjs` | Every build | **Wrap.** It emits the same `<!-- id=… v=… -->` Markdown that `desk()` consumes, so RN2 can be replayed from the local outline in the desk's own account with no network. |

## Notes, Pages and structure

| Capability | Files and key functions | Tests | Availability | Verdict and notes |
| --- | --- | --- | --- | --- |
| Outline model | `src/domain.mjs`: `bullet`, `index`, `descendants`, `move`, `uuid`; `src/data-store.ts` (`Node`, `Workspace`) | `tests/domain.test.mjs`, `tests/data.test.mjs` | Every build | **Direct.** Project roots and promoted records are ordinary bullets. |
| Markdown to bullets | `src/ai-markdown.mjs`: `parseMarkdown`, `itemsToBullets`, `outlineMarkdown` | `tests/ai-structure.test.mjs` | Every build | **Direct** for explicit promotion and for context-pack Markdown. |
| Backlinks, mirrors, links | `src/relations.mjs`: `backlinks`, `mirrorLocations`, `createMirror`, `internalLink`, `notePath`; `src/Connections.tsx` `ConnectionPanel` | `tests/relations.test.mjs` | Every build | **Direct.** Users link personal notes to promoted records. Imported records are never mirrored automatically. |
| Unlinked mentions and aliases | `src/note-discovery.mjs`: `aliasesFor`, `unlinkedMentions` | `tests/note-discovery.test.mjs` | Every build | **Direct.** An `Aliases:` Trait on an Agent note gives declared aliases for discovery. |
| Local graph | `src/local-graph.mjs` `localGraph`; `src/LocalGraph.tsx` | covered through the connections UI | Every build | **Direct** for promoted notes only. |
| Search and live queries | `src/search.mjs` `searchMatcher`; `src/query-block.mjs` `queryOf`, `queryResults` (limit 20); `src/QueryBlock.tsx` | `tests/search.test.mjs`, `tests/pkm-capture.test.mjs` | Every build | **Direct.** A `#query trait:status:blocked` block works on promoted records with no new code. |
| Pages | `src/pages.mjs`, `src/PageEditor.tsx`, `src/page-blocks.ts` | `tests/pages.test.mjs` | Staging, with an open production blocker | **Direct, no edits.** Page files belong to [PR 220](https://github.com/renx777/remonook/pull/220) and the Pages owner. A user may promote a decision into a Page manually. |
| Templates | `src/note-templates.mjs`: `noteTemplates`, `saveNoteTemplate`, `instantiateNoteTemplate` | `tests/note-metadata.test.mjs` | Every build | **Direct (Slice 3).** The starter "Connected project" root becomes a built-in template. The suggested sections are listed in UX.md. |
| Traits | `src/traits-block.mjs`: `noteTraits`, `setNoteTrait`, `traitsFromPreview`, `applyPreviewTraits`, `knownTraitNames` | `tests/traits-block.test.mjs` | Trait views are staging-first | **Direct.** `applyPreviewTraits` fills only empty Traits, which becomes the refresh rule that protects user edits. |
| Supertags | `src/supertags.mjs`: `superRegistry`, `installSuperStarter`, `SUPER_STARTERS`, `applySupertags`; `src/Supertags.tsx` | `tests/supertags.test.mjs`, `tests/supertags-portability.test.mjs` | `supertagsAvailable()` is false in production | **Extend (Slice 3).** Add starters for Agent, Assignment, PR, Decision and Milestone under a reserved prefix such as `#cp-agent` so they can't collide with user tags. |
| Smart Collections and saved views | `src/traits-block.mjs`: `smartMembers`, `traitView`, `groupCollection`, `boardColumns`; `src/BulletCollection.tsx`; `src/TierList.tsx` | `tests/smart-collections.test.mjs`, `tests/smart-collections-app.test.mjs`, `tests/smart-collections-add.test.mjs` | Staging-first. Open PR 114 extends this area | **Direct** over promoted records, as a status board or attention list. |
| Note properties (legacy) | `src/note-properties.mjs` | `tests/note-metadata.test.mjs` | Superseded by Traits on staging | **Avoid.** Use Traits. |
| Inbox | `src/inbox.mjs` `processInbox`; `src/InboxView.tsx` | `tests/inbox.test.mjs`, `tests/inbox-view.test.mjs` | Every build | **Pattern only.** The agent inbox is a widget over facts, not the personal capture Inbox, so the two don't mix. |
| Settings panels | `src/SettingsLayout.tsx` panel list (gated rows such as `supertags`); lazy panels rendered in `src/main.tsx` near line 2905 | `tests/app.test.mjs`, `tests/tag-settings-app.test.mjs` | Every build | **Extend (Slice 1).** One gated row and one lazy render line. This is the Slice 1 surface because it writes nothing synced. |
| Status badge | `src/status-badge.mjs` `statusBadge` | `tests/status-badge.test.mjs` | Every build | **Direct** for state chips. |
| Device-only workspaces | `src/workspaces.ts`, `src/workspace-copy.ts`; `docs/WORKSPACES.md` | `tests/workspaces.test.mjs`, `tests/workspace-copy.test.mjs`, `scripts/e2e-sync.mjs` | Every build | **Direct for testing.** The e2e check already asserts that a device-only workspace makes no sync requests. Slice 1 testing reuses it. |

## Visual and time surfaces

| Capability | Files and key functions | Tests | Availability | Verdict and notes |
| --- | --- | --- | --- | --- |
| Dashboard widgets and tabs | `src/dashboard.mjs`: `widgetCatalog`, `addWidget`, `updateWidget`, `validateDashboard`, `dashboardTabs`; `src/Dashboard.tsx` (kind switch near line 248) | `tests/dashboard.test.mjs`, `tests/dashboard-app.test.mjs` | Staging-first (`docs/DASHBOARD.md`) | **Blocked until forward-compatible (Slice 1b).** `validateDashboard` throws on unknown kinds on client and server (ADR, decision 10). Then add a `connectedProject` kind with `settings:{projectId}`. Stale open PR 140 also edits `src/Dashboard.tsx`. |
| Google Tasks widget pattern | `src/GoogleTasksWidget.tsx`, `src/GoogleTasks.tsx` | `tests/google-tasks-widget.test.mjs` | Staging | **Pattern.** It shows how a widget reads an external source through the Worker and shows connection health. |
| Calendar events | `src/calendar-events.mjs`: `calendarEvents`, `saveCalendarEvent`, `eventsOnDate`; `src/CalendarView.tsx` | `tests/calendar-events.test.mjs`, `tests/calendar-planning.test.mjs` | Every build | **Extend (Slice 3).** Milestones appear as a read-only overlay computed from facts, not saved into `web.calendarEvents`. Personal reminders use the existing save path. |
| Trackers and stats | `src/trackers.mjs` `setTrackerValue`; `src/tracker-stats.mjs` `series`, `periodTotal`; `src/CalendarTrackers.tsx` | `tests/trackers.test.mjs`, `tests/tracker-stats.test.mjs`, `tests/daily-trackers.test.mjs` | Every build | **Gap for source-backed metrics.** Trackers store manual values. Event counts should render with `tracker-stats` helpers from computed series, never written into `web.trackers`. Unknown days must stay distinct from zero. |
| Weekly review and journal | `src/weekly-review.mjs` `dayKey`, `weekKey`; `src/dashboard-day.mjs` | `tests/review-planning.test.mjs`, `tests/dashboard-day.test.mjs` | Every build | **Direct** for day and week keys. The journal itself is new (Slice 3). |
| Infinite Canvas | `src/json-canvas.mjs`: `createCanvas`, `changeCanvas`, `parseCanvas`, `CANVAS_LIMITS` (400 nodes, 800 edges, 2 MiB), `safeCanvasUrl`; `src/CanvasStudio.tsx` | `tests/json-canvas.test.mjs` | `canvasEnabled` false in production (`src/main.tsx:249`) | **Direct (Slice 4).** Boards live in `web.canvases`, and cards and edges are keyed maps with atomic positions, so a generator adds only missing cards and never moves existing ones. Linked note cards need promoted notes. |
| Excalidraw | `src/DrawingEditor.tsx`, `src/excalidraw-config.ts`, `src/visual-notes.mjs` `drawingFile` | `tests/visual-tools.test.mjs` | Every build | **Direct, manual only.** Users link drawings from project notes. No auto-generated scenes. |
| Mermaid and Pele diagrams | `src/diagram-renderer.ts`, `src/DiagramEditor.tsx` | `tests/diagrams.test.mjs` | Every build | **Direct (Slice 4).** Generated sequence and dependency text must be escaped and bounded. |
| Mind maps | `src/MindmapView.tsx`, `src/mindmap-preview.mjs`, `src/mindmap-style.mjs` | `tests/mindmap-app.test.mjs`, `tests/mindmap-preview.test.mjs` | Every build | **Direct.** A mind map of the promoted project root shows scope with no new code. |
| Pinboard | `src/pinboard.mjs`: `setPinned`, `pinBoards`, `setBoard`; `src/Pinboard.tsx` | `tests/pinboard.test.mjs`, `tests/pinboard-boards.test.mjs`, `tests/pinboard-ui.test.mjs` | Every build | **Direct.** Opt-in pins of promoted records on a named board. |
| Split panes | `src/WorkspacePanes.tsx` | `tests/panes-app.test.mjs` | Every build | **Direct** for side-by-side review of a record and its PR notes. |

## Connectors, AI and backend

| Capability | Files and key functions | Tests | Availability | Verdict and notes |
| --- | --- | --- | --- | --- |
| Per-account external connector | `cloud/google-tasks.mjs` (`seal`, `unseal`, bounded JSON, versioned connection rows, `invalid_grant` handling); `cloud/google-tasks.sql` | `tests/google-tasks.test.mjs` | Staging Worker | **Pattern (Slice 2).** The GitHub route copies its structure: AES-GCM-sealed secrets bound to `uid:version`, `Cache-Control: no-store`, 15-second timeouts, `redirect:'manual'`, and a 1 MiB response cap. A GitHub App needs installation tokens rather than refresh tokens. |
| Worker routing and auth | `cloud/worker.mjs` (Firebase JWT verification; `/integrations/*` dispatch near lines 64–75) | `tests/cloud.test.mjs` | Staging and production Workers | **Extend (Slice 2)** with one `/integrations/github/` dispatch line. This needs a separately approved Worker deployment. |
| MCP server | `cloud/mcp.mjs`, `cloud/mcp-oauth.mjs`, `src/mcp-tools.mjs` `TOOLS`, `src/local-mcp.ts` | `tests/mcp.test.mjs`, `tests/mcp-oauth.test.mjs` | Staging endpoint documented in `docs/MCP.md` | **Defer (Slice 6).** MCP OAuth is not GitHub OAuth. Promoted notes are already visible to MCP as ordinary notes. A scoped read tool for facts needs its own review. |
| Hand-off to the user's AI | `src/ai-handoff.mjs`: `handoffPrompt`, `handoffLinks` | `tests/ai-handoff.test.mjs` | Every build (PR 94 extends it) | **Pattern** for the context pack: preview, then copy. No automatic dispatch. |
| AI Assist and Trait Fill | `src/AiAssist.tsx`, `src/trait-fill.mjs` | `tests/ai.test.mjs`, `tests/trait-fill.test.mjs` | Staging | **Defer (F10).** |
| HTML sanitization | `dompurify`, as used in `src/Bookmarks.tsx`, `src/CanvasStudio.tsx`, `src/local-article.ts`; `safeCanvasUrl` | per feature | Every build | **Direct.** Repository text renders as plain text by default. Any Markdown goes through the existing allow-list. |
| Sync v3 | `src/sync-buckets.mjs` (`leafBucket`, 16 root buckets), `src/sync-outbox-v3.mjs`, `cloud/sync-v3.mjs` | `tests/sync-v3.test.mjs`, `tests/sync-buckets.test.mjs` | Staging. Production runs v2 | **Do not change.** New synced state stays small and keyed (see ADR, decision 3). |

## Genuine gaps

1. **Protected imported fields.** No bullet-level ownership exists. The mitigation is the `applyPreviewTraits` fill-only-empty rule plus a `NoteMapping.fieldHashes` check. No editor-level locking.
2. **Source-backed metrics.** Trackers are manual. Computed series are rendered, not stored.
3. **Fact cache.** No generic device-local external cache exists. `src/article-cache.mjs` and `src/study-widget-cache.ts` are the precedents for a small IndexedDB store keyed by `accountLocalKey`.
4. **GitHub transport.** Nothing exists yet. Slice 2.
5. **HARNESS/1 parser.** The canonical source isn't available (F3).
