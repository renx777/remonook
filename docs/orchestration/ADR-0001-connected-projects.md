# ADR-0001 · Connected Projects architecture

- **Status:** Proposed for independent review (Slice 0). Not accepted until the owner approves.
- **Date:** 2026-12-14. **Baseline:** `d7d86c9613b5acc78dc68882ed43f19c593567b2`.
- **Context documents:** [specification §4–§7](https://github.com/renx777/remonook/blob/docs/github-orchestration-plan/docs/GITHUB-ORCHESTRATION.md), [reuse matrix](REUSE-MATRIX.md), [contracts](CONTRACTS.md), [AGENTS.md](../../AGENTS.md), [SYNC-V3](../SYNC-V3.md).

## Context

The owner wants RemoNook to observe multi-agent coordination that already happens in GitHub (issues, PRs, reviews, CI, structured comments) and in the private RN2 Agent desk, and to relate it to personal notes. Three protocols exist, each with its own canonical transport: HARNESS/1 (external, issue comments), REMONOOK/1 (this repository, issue and PR comments) and RN2 (private desk bullets). RemoNook must not become a fourth, competing ledger. User data protections in AGENTS.md and SYNC-V3 are binding.

## Decisions

### 1. Observe only; canonical sources stay canonical

RemoNook reads. It never creates, edits or closes issues, comments, reviews, labels or desk events, and it never merges, deploys, spends or launches agents. GitHub is canonical for issues, PRs, reviews, milestones and checks. Each protocol's own transport is canonical for its coordination events. RemoNook owns only user annotations, layout, preferences, local read state and explicitly promoted notes.

*Rejected:* a RemoNook-side task ledger synced back to GitHub. Two editable ledgers diverge, and write-back needs permissions the owner hasn't granted (F10).

### 2. Pipeline of pure stages behind a thin transport

```
Transport (fixture | GitHub REST via Worker | local outline)
  → Adapter.detect → Adapter.normalize
  → Fact store (device-local): work items, open-PR snapshots, checks, plain-comment summaries,
                               and raw envelope comments (full body, at most 6,000 characters)
  → reduce(facts, now): re-runs the protocol state machine (assess / desk) from scratch
  → ProjectState + Warnings (never stored) → surfaces
```

Every stage after transport is a pure function of its inputs, with no clock, network or randomness inside (`now` is passed in). Ownership and handoff state is **computed in `reduce` on every call, never stored**, so staleness and head-change warnings stay correct offline. That needs the protocol's raw inputs, so the fact store keeps raw envelope comments, and only those, at full length. Plain comments keep a summary and a pointer. Replay of the same facts in any order yields the same state. The normative rules are in [CONTRACTS.md](CONTRACTS.md#where-ownership-state-is-computed-normative). This matches how `harness/protocol.mjs` already works and lets the same code run in Node tests, the browser and, later, the Worker.

*Rejected:* calling the `gh` CLI or executing repository code in the app runtime (spec §4). `scripts/agents.mjs` stays a developer tool.

### 3. Three storage tiers; external facts never enter the synced document

| Tier | Holds | Where | Why |
| --- | --- | --- | --- |
| Facts | Work items, open-PR snapshots, checks, plain-comment summaries, raw envelope comments (full body), SourceRefs, checkpoints | Device-local IndexedDB per account (`accountLocalKey`), bounded window. Not used in Slice 1, where fixtures are read directly | `leafBucket` in `src/sync-buckets.mjs` routes all of `web.<namespace>` into one of 16 shared root buckets. A raw event cache there would grow every sync of that bucket, enlarge backups, and replicate private repository text to every device whether or not it is connected. Facts can always be fetched again. |
| Synced settings | `web.connectedProjects`: project config and dismissed warning keys only | Sync v3 document, keyed maps with tombstones (the `web.dashboard` pattern) | User-owned and needed on every device. It shares one root bucket with other namespaces, so it is capped at 5 projects, 200 dismissals each and 64 KiB in total. NoteMappings travel with the promoted note's own row instead ([CONTRACTS.md](CONTRACTS.md#synced-settings-shape-slice-2-needs-sync-owner-review)). |
| Notes | The project root and records the user promotes | Ordinary bullets and Traits | Full PKM reuse: backlinks, queries, collections, mind maps, MCP visibility. Created only by explicit action. |

Facts tier, later (Slice 5): a server-side D1 projection may hold webhook-fed facts for incremental fetch. That needs separate approval because it adds tables and a Worker deployment.

*Rejected:* writing every comment as a bullet (spec §4), which would make the CRDT document duplicate GitHub. Also rejected: `web.*` fact storage, which is bucket bloat.

### 4. Adapters are framework-independent modules with a fixed contract

Each adapter exports `id`, `version`, `detect`, `normalize` and an optional `reduceExtras`, in plain ESM with no React, DOM, Node built-ins or network ([contract](CONTRACTS.md#adapter-contract)). Transports are separate and inject raw pages. The adapter registry is a static list, never discovered from the repository.

- **Generic GitHub** is always available and is the fallback for unknown or malformed protocols.
- **REMONOOK/1** wraps `harness/protocol.mjs` `assess` unchanged.
- **RN2** wraps `harness/desk.mjs` `desk` over `readTool` output from the local outline, opt-in and same-account only.
- **HARNESS/1** is a registered placeholder that reports `unsupported` until its canonical source is supplied (F3).

Protocol-specific semantics stay inside each adapter: for example, ACK does not transfer ownership in REMONOOK/1. The shared reducer works only on normalized kinds plus each adapter's declared `ownershipModel`.

### 5. Identity by immutable IDs; events by ID plus revision

Projects are keyed by `(accountId, provider, repoId)` where `repoId` is GitHub's numeric repository ID, never `owner/name`. Events are keyed by `sourceId` (for example `gh:issue_comment:<repoId>:<commentId>`) and carry `revision` (`updated_at`). A later revision replaces the earlier one in the fact store and is flagged as edited. An edited structured message never creates a new claim (it follows the protocol's own rule, as `assess` does). Renames update display names only.

### 6. Refresh never overwrites the user

Promoted notes record a `NoteMapping` with per-field hashes of what was imported. On refresh a field is updated only when the current note value still equals the last imported hash, or is empty (the `applyPreviewTraits` rule). Otherwise the change is offered as a reviewable difference. User-created children are never touched. Disconnect deletes facts and settings for that project and leaves notes in place.

### 7. Gated, opt-in, staging-first

`connectedProjectsAvailable = import.meta.env.VITE_REMO_ENV !== 'production'` follows the `supertagsAvailable` pattern, plus a per-account opt-in. Gating render alone still ships the chunk: a module-level `React.lazy(()=>import(…))`, like `CanvasStudio` at `src/main.tsx:247`, is emitted in every build. To keep the code out of production bundles, the dynamic import itself must sit inside that statically replaceable condition so Rollup removes it. Nothing appears until a user creates a project. No new top-level tab (spec §7). A production release needs its foundations (Dashboard, Traits views, Canvas, Sync v3) released first and explicit owner approval per AGENTS.md.

### 8. Live GitHub access through an owner-controlled GitHub App, server-side only

From Slice 2 the Worker holds the App's private key and mints one-hour installation tokens scoped with `repository_ids` and read-only `permissions` per request. The browser never sees a GitHub credential. Connection rows follow `cloud/google-tasks.sql`. The client receives only normalized JSON for repositories the installation and the RemoNook account binding both allow. Details are in [SECURITY.md](SECURITY.md).

### 9. Deterministic first; AI optional and later

Parsing, warnings, counts, journals and layouts need no model. AI summaries, if approved (F10), consume the same bounded context pack the user can preview.

### 10. No new synced widget kind until dashboard validation is forward-compatible

`validateDashboard` in `src/dashboard.mjs:145` **throws** for any widget kind missing from its own `widgetCatalog`. The same function runs on the server (`cloud/sync-v2.mjs`, and `cloud/sync-v3.mjs` through `checkRoot` in `src/sync-checks.mjs`). It also runs on the client when the local workspace loads (`src/data-store.ts:241` and `:723`), on save (`:271`), in merge (`src/cloud-merge.mjs:119`), in receive validation (`src/sync-validate.mjs:81`) and in diagnostics.

So the consequence is worse than a refused dashboard. An installed older build (a Tauri shell or a cached PWA) that receives an unknown kind can **fail to load or merge the whole workspace**. Deploying the Worker first protects only the server.

The only safe order is:

1. Ship forward-compatible validation, where unknown kinds are kept and ignored.
2. Wait until it has reached every client in use. That may need a minimum-client-version gate the sync owner defines.
3. Only then let any client save the new kind.

Until then Slice 1 writes nothing to `web.dashboard`. Its UI is a Settings panel, and the dashboard widget is deferred to Slice 1.5 or later.

## Consequences

- **Positive:** no sync protocol, schema or Worker change in Slice 1. The harness core is reused verbatim. Each adapter is testable offline with fixtures. Facts can be discarded and fetched again at any time.
- **Negative:** facts are per device, so a second device must fetch again (acceptable, since GitHub is canonical). Offline views show only what that device last fetched, labelled with freshness. `web.connectedProjects` adds a new synced namespace that sync owners must review before Slice 2 writes it. Slice 1 writes nothing synced.
- **Risks** are tracked in [TESTING.md](TESTING.md#risk-register).

## Rollback

Turning the flag off hides every surface. Deleting the IndexedDB store removes facts. `web.connectedProjects` is additive and ignored by older builds, as `web.trackers` is today. Promoted notes are ordinary notes and stay.
