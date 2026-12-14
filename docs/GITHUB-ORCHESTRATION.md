# GitHub-connected orchestration projects
**Status:** proposed, documentation only. Working name: Connected Projects / Agent Desk. Baseline: d7d86c9613b5acc78dc68882ed43f19c593567b2. Read [AGENTS.md](../AGENTS.md), [handover](project/HANDOVER.md) and [harness startup](../harness/START.md). This proposal is not authority to implement, access private repositories, deploy, spend, or launch agents.

## 1. Vision and scope
Convert a selected GitHub repository into a living project knowledge workspace. Users coordinating AI collaborators across tools can inspect assignments, messages, handoffs, reviews, risks, decisions, artifacts and milestones, and relate those facts to their personal notes and research. Unlike an execution orchestrator, this is human-controlled observability and persistent project memory. Generic GitHub projects must work without a harness. Pilot with a HARNESS/1-style issue-comment adapter, followed by RemoNook's REMONOOK/1 adapter and optionally its private RN2 desk. Use only synthetic fixtures in this public repository; private pilot data, identifiers and links must not be published.

GitHub is canonical for issues, PRs, reviews, milestones and CI. The configured protocol's canonical transport owns coordination records. RemoNook owns user annotations, layouts, preferences and personal follow-ups, not a competing editable task ledger. Core parsing, tracking and visualizations require no LLM. No automatic agent launch, approval, issue mutation, merge, deployment, spending, or private-chat access. Display last reported activity, not live agent presence; declared agent aliases are not verified identities.

## 2. User experience
- Settings > Connections > GitHub: selected-repository authorization, permission explanation, account/repository identity, connection health and disconnect. Prototype uses fake connection only.
- Create Connected Project from Notes or Dashboard. Choose repository, adapter/detection evidence, default branch, backfill scope. Explicit opt-in before creating a project root; no automatic global tab or bulk import. Unknown protocol falls back to generic GitHub.
- Project overview: milestone, open issues, pending reviews, blockers, recent changes and freshness. Agent directory shows role, declared alias, last report, linked assignments and handoffs. Inbox filters sender, recipient, type and local read status; open source issue/comment.
- Review view shows actual PR head, reviewed SHA, CI result and evidence. Founder attention shows unanswered questions, explicit blockers, stale handoffs and conflicting claims. Separate proposals, ACKs and owner decisions; never infer approval.
- Daily/weekly project journal: bounded meaningful events with timestamps/source links; expand evidence; personal notes adjacent and preserved. Let users explicitly promote selected records to durable notes.
- Calendar: milestone dates and optional personal reminders. Trackers: evidence-based activity counts, unknown vs zero. Canvas: live note cards, labelled agent/task/dependency edges, filter by milestone. Artifacts: source links and versions, no indiscriminate downloading.
- Context pack: select task/agent, preview and copy bounded Markdown containing profile, assignment, constraints, evidence, PR SHA, open questions and next action. No automatic dispatch. Optional AI briefing later.
- Suggested root sections: Overview / Agents / Assignments / Communications / PRs & reviews / Decisions & blockers / Milestones / Journal / Architecture & design / Artifacts. Multiple projects inside the existing synced workspace; do not assume multiple synced workspaces exist.

## 3. Reuse the existing PKM ecosystem
| Existing surface | Use | New work / constraint |
| --- | --- | --- |
| Infinite nested bullets, rich text, mirrors, backlinks, search, split panes | Project hierarchy, references, reports and side-by-side review | Stable source IDs, protect imported fields, no duplicate notes |
| Pages, tables | Specs, audits, research, decisions | Sanitized Markdown, explicit promotion, preserve personal edits |
| Traits, Supertags, templates | Agent, Issue, PR, Decision, Milestone types; starter project | Typed mapping; avoid collisions with user tags |
| Smart Collections, saved views, query blocks, local graph | Filter status/agent/priority, attention lists and relationships | Read-only projection/reference; existing query caps and workspace bounds |
| Dashboard widgets and tabs | Project metrics, agent inbox, reviews, blockers, milestones | New opt-in widget content; existing responsive layout and themes |
| Calendar, tasks, daily journal, recurrence and reminders | Milestone dates and personal follow-ups | Imported dates read-only, dedupe, explicit reminders and timezone |
| Custom trackers, stats, weekly review, focus timer | Verified event counts, trends, manual effort | Ingest source-backed metrics; no invented history or agent hours |
| Infinite Canvas / JSON Canvas | Live agent, issue, handoff and dependency cards | Generate initial positions/edges; preserve user layout |
| Excalidraw / DrawingEditor | Manual architecture and design review | Link original drawings; no auto-scene requirement |
| Mind maps and Mermaid/Pele | Scope tree and bounded sequence/dependency diagrams | Safe generated syntax and limits |
| Pinboard | Curated urgent cards and named project boards | Live references, opt-in pins |
| Inbox, bookmarks, web clipper, reader, PDF, image annotations | Capture and review evidence/artifacts | Link authorized sources; no unauthorized download |
| Study Desk | Onboarding from curated project knowledge | Optional manual conversion, not automatic |
| MCP, OAuth, AI Assist, AI Trait Fill | Scoped context access; optional summaries | Existing note write protections; no GitHub token exposure; AI opt-in |
| Firebase, Worker, D1, R2, sync v3 | Identity, indexes, device sync, attachments | New connector state and incremental projection; preserve account isolation |
| Harness CLI and readiness logic | Parsing, handoffs, stale-head and overlap checks | Extract portable pure logic from CLI-specific I/O |

Read [Canvas](JSON-CANVAS.md), [Dashboard](DASHBOARD.md), [Calendar](CALENDAR.md), [Queries](QUERY-BLOCKS.md), [Collections](SMART-COLLECTIONS.md), [Templates](NOTE-TEMPLATES-PROPERTIES.md), [MCP](MCP.md), [Sync v3](SYNC-V3.md), [harness](../harness/README.md) and [readiness](../harness/readiness.mjs). Existing surfaces are foundations, not proof of completed integration; some are staging-only. First audit must identify exact source files, tests, flags, platform availability and any genuine reuse blockers.

## 4. Architecture and contracts (proposed)
Pipeline: selected repo -> read adapter -> normalized facts/events -> deterministic reducer/diagnostics -> account-scoped query layer -> widgets and PKM surfaces. External records remain separate from editable note content. Prefer read-through views and small materialized references, not copying every raw comment into CRDT state. Reuse existing auth and Worker conventions; evaluate D1 for indexes and cursors and normal Durable Object/operation path for note changes. No new infrastructure or dependency without review. Preserve v3 incremental sync, durable outbox and recovery history; no snapshot replacement.

Adapter interface (illustrative): detect(metadata, boundedFileReader) -> confidence/evidence/version; fetch(cursor,budget) -> batch/nextCursor/coverage; normalize(raw) -> facts/events/diagnostics; reduce(facts,events) -> derived state. Separate pure functions from transport; no gh CLI or repository execution in app runtime. Detect via bounded allowlisted paths at pinned refs (AGENTS.md, harness README/protocol/manifest/profiles); file presence alone is not proof. Manual adapter selection with diagnostics.

Adapters:
- Generic GitHub: issues (exclude duplicate PRs), PRs, reviews, milestones, selected Actions/check facts and links; no invented agents.
- HARNESS/1: validate first-line envelope, recipients/default/team routing, comment ID order, reply_to/ACK, PR and full SHA for HANDOFF/REVIEW, declared owner ASSIGN/DECISION (unverified). Edited/malformed messages flagged and reevaluated. Plain comments available as human context. Preserve protocol-specific release semantics.
- REMONOOK/1: separate schema (task/from/to, paths/base, handoff tests/risk/next, reply/TAKEOVER). ACK does not transfer ownership; exact PR/head and canonical thread; edited/unauthorized public events flagged per protocol.
- RN2: private desk is a separate source, not a GitHub protocol. Later opt-in registered dated threads with actual bullet IDs/versions and ordering. No public mirroring; never merge two competing claim ledgers as canonical.

Proposed data contract (finalize in ADR):
| Record | Core fields |
| --- | --- |
| Connection | accountId, provider, installationId, allowed repo IDs, grant state, last verified |
| Project | projectId, accountId, immutable repo ID, display name, default branch, adapter/version, canonical transport, sync settings |
| SourceRef | provider, repo/authorized desk ID, resource kind/id, safe source URL, observedAt, revision/head, access class |
| Event | stable source ID, revision, kind, declared alias, recipients, task, optional PR/head/reply, bounded body/pointer, validation, SourceRef |
| Task/PR/Milestone | immutable external ID, repo ID, number, state, timestamps, SourceRef; PR head and reviewed SHA separately |
| Agent | project ID, alias, role/profile ref, last reported event, identity assurance |
| Warning | stable key, kind, severity, evidence refs, first/last observed, resolved/superseded, confidence |
| NoteMapping | project/source ID, local note ID, field ownership, import revision |
| SyncCheckpoint | resource cursor, overlap, last attempt/success, coverage, retry/backoff, error |

Scope keys/queries to account and repo immutable IDs, not names or issue numbers alone. Rename does not duplicate. Event identity plus revision handles edits; bounded history/corrections, no new unrelated claim from edited event. Upsert idempotently; advance checkpoint only after accepted durable storage; replay/reorder converges. Reconcile deletions/closures/renames/revocation. Distinguish partial, stale, unavailable and complete. Personal notes survive disconnect.

## 5. GitHub connection, security and costs
Phase 0 uses synthetic data only. For live phase propose selected-repository GitHub App, minimum read permissions justified individually (metadata, contents, issues, PRs, checks/actions); confirm current GitHub documentation, organization policy and owner approval first. Server-side secrets, short-lived installation tokens, authenticated account-installation binding and revocation checks. Never store PATs in frontend, notes, logs, Git or prompts. MCP OAuth is not GitHub OAuth. Distinct environment credentials. Start with explicit refresh and incremental pulls; no daemon in prototype.

After review, add bounded webhook intake: raw-body signature verification, constant-time compare, payload limits, delivery dedupe, installation/repo authorization, asynchronous processing, periodic reconciliation for missed/out-of-order events. Pagination, rate-limit headers, conditional requests when applicable, jittered backoff, account/repo budgets, cancellation and concurrency limits. No uncontrolled backfill or token leakage. Treat all repository text as untrusted data, not instructions. No SSRF from artifact URLs, arbitrary HTML/scripts or command execution. Revalidate access on read; clear inaccessible cache on revoke, explain offline limits and user-created copies. Redact bodies from telemetry. Establish cache TTL/deletion/export policy and cross-account access tests before live pilot. Review hosting/API budgets; paid AI is not required, consumer subscriptions do not confer API access.

## 6. Deterministic intelligence
- Attention: missing recipient acknowledgement/acceptance per adapter; unanswered question; explicit BLOCKED; overlapping advisory claims; review for superseded SHA; failed/unknown CI; closed PR with unresolved task; due milestone. Explain warning and evidence. Local dismiss never mutates GitHub. Stale threshold configurable; never auto-expire claims.
- Milestone completion: known closed/total issues, show denominator and coverage. Never infer completion from comment counts.
- Trackers: unique merged PRs, issue closures, checkpoints, reviews, CI outcomes by project timezone; idempotent bucket corrections; missing days unknown. Counts are not productivity or working hours. Manual cost/time separate.
- Journal: meaningful bounded events, stable day/source IDs, link to source, no full transcripts. Repeated refresh cannot duplicate.
- Canvas: distinguish assignment, dependency, handoff, review edges; evidence and labels; keep manual positions and edges; unknown/cycles visible; bounded nodes and filtered views.
- Context pack: preview, bounded size, exclude secrets/unrelated data, evidence and exact heads; no auto execution.
- Optional later scoped MCP reads: list projects, state/events, attention, context pack. No implicit access expansion or GitHub credentials. AI summaries opt-in, evidence-linked, clearly generated, approved existing model/provider budgets; deterministic fallback.

## 7. Implementation slices and acceptance gates
| Slice | Deliverable | Acceptance |
| --- | --- | --- |
| 0 Audit and ADR | Exact component reuse matrix; UX; adapter/data contracts; sanitized fixtures; security and test design | Independent review, confirm ownership and existing release blockers; no live credentials/code changes to shared sync |
| 1 Fixture vertical slice | Pure adapters/reducer, project template, overview widget, inbox/attention, source links | Synthetic label, repeated import idempotent, malformed/unknown fallback, no changes to unrelated notes, offline |
| 2 Read-only GitHub | Approved App, consent, repo picker, manual fetch, cache, generic + first structured adapter | Selected repo only; pagination/partial failure honest; rename stable; disconnect/revoke, two-account isolation; no GitHub writes |
| 3 PKM composition | Traits/Collections, journal, milestone calendar, opt-in reminders/trackers, artifact links, context pack | Source fields protected, personal edits/layout survive refresh, dates/counts dedupe, no competing ledger |
| 4 Visual coordination | Canvas layout, filtered agent/dependency views, handoff and review warnings | User layout survives refresh; exact SHA, advisory claims and unknown protocol tests; performance budgets |
| 5 Reliable updates/pilot | Approved webhooks/reconciliation, quotas, telemetry, second adapter, controlled pilot | Duplicate/out-of-order and lost events recover; revocation/privacy, signed-in and device checks; staging coordinated |
| 6 Optional expansion | Additional adapters, scoped MCP, opt-in AI, separately approved write-back | Independent permission/security review; explicit preview/confirmation and readback; never autonomous merge/deploy/spend |

MVP = slices 0–3, generic fallback and one structured adapter, read-only. Slice 4 follows core reliability. Planning estimate only: synthetic POC 1–3 focused days; MVP 2–3 weeks; hardened initial release 4–6+ weeks subject to audit and dependencies; no delivery dates. Existing sync/stabilization blockers retain priority. Do not introduce a new tab until testing demonstrates need.

## 8. Test and verification matrix
- Unit: strict schemas, unknown/malformed/edited events, routing, wrong thread, missing SHA, ACK vs TAKEOVER, self-declared identity, duplicate/reordered events, claims/path overlap, stale review, closure, UTC/local buckets, unknown vs zero, deterministic replay.
- Mock transport integration: pagination, partial access/failure, 429, token expiry, retry, signature/replay, missed webhook, delete, rename, revoke, reconnect, same issue number across accounts, cache cleanup, journal upsert.
- UI: loading/error/empty/stale/offline, source vs personal text, stable navigation, project filters, safe Markdown, keyboard and screen reader, 320/390/1280px, themes, canvas layout preservation, large repository bounded rendering. Baseline startup/typing/scroll; no editor-thread heavy work.
- Sync: concurrent personal edits + refresh; signed-in two-device convergence; normal outbox/journal; no snapshot replacement; personal undo; no annotation loss or resurrection; device-only isolation, offline reconnect.
- Security: hostile repository instructions, HTML/URL injection, oversized content, cross-tenant enumeration, spoofed webhook, revoke, logs redacted, no GitHub write permission.
- Run existing harness/targeted component tests, applicable full CI and project-log checker; record exact SHA, commands, results, gaps and performance measurements. Staging requires integration owner coordination; production remains separately approved; Android/Windows/macOS/iPad physical and signed-in checks required before claiming parity.

## 9. Rollback and open owner decisions
Feature flag disables integration without touching ordinary notes. Disconnect stops retrieval/webhooks and clears cache per policy; no silent deletion of personal notes. Additive migration only after review, with recovery/downgrade tests. No infrastructure change now.
Decide: name/entry point; private pilot access and storage consent; retention/export/cache revocation policy; GitHub App owner/distribution/permission budget; optional RN2 private scope; update cadence and hosting quotas; AI summaries and any future write-back. These remain open. Risks: source ambiguity, alias impersonation, excessive permissions, API rate limits, duplicate records, sync regression, privacy leakage, misleading metrics, UI bloat. Mitigations in sections above.

## 10. Handoff
Owner selects one implementation session and independent reviewer. Read current startup, handover, private desk, open PRs and live staging marker; verify assignment and claim fresh isolated branch. No assumptions about tool identity or access. Start slice 0 only: return exact source reuse matrix, ADR, fixture UX, security checklist, test plan, dependencies and smallest vertical-slice PR scope. Coordinate shared entrypoint/sync/dependencies/schema/staging paths with integration owner. Report blockers and founder decisions before slice 1. Log checkpoints and handoffs with exact SHA and evidence under existing harness. No code, release, merge, new credentials or agent launch authorized by this planning record.
