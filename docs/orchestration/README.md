# Connected Projects · Slice 0 audit and design

**Status:** Slice 0 deliverable for independent review. Documentation and synthetic fixtures only. Nothing here authorizes Slice 1, live GitHub access, credentials, infrastructure, merges or releases.

- **Baseline:** `main` at `d7d86c9613b5acc78dc68882ed43f19c593567b2`. The live staging marker reported the same commit (release `2026-11-14.1`) when this audit was taken.
- **Specification:** [docs/GITHUB-ORCHESTRATION.md on the planning branch](https://github.com/renx777/remonook/blob/docs/github-orchestration-plan/docs/GITHUB-ORCHESTRATION.md) ([PR 224](https://github.com/renx777/remonook/pull/224)). Section numbers below (§) refer to that document.
- **Change record:** [2026-12-14-orchestration-slice0](../project/changes/2026-12-14-orchestration-slice0.md).

| # | Deliverable | Document |
| --- | --- | --- |
| 1 | Component reuse matrix with exact paths, tests, flags and platform status | [REUSE-MATRIX.md](REUSE-MATRIX.md) |
| 2 | Architecture decision record | [ADR-0001-connected-projects.md](ADR-0001-connected-projects.md) |
| 3 | Data models, adapter contracts and protocol review | [CONTRACTS.md](CONTRACTS.md) |
| 4 | UX on existing surfaces | [UX.md](UX.md) |
| 5 | Security and permissions | [SECURITY.md](SECURITY.md) |
| 6 | Testing and implementation strategy | [TESTING.md](TESTING.md) |
| 7 | Smallest viable vertical slice | [SLICE-1-SCOPE.md](SLICE-1-SCOPE.md) · next: [SLICE-2-SCOPE.md](SLICE-2-SCOPE.md) (live RN2, proposal) |
| 8 | Founder decisions and dependencies | Below |
| — | Synthetic fixtures | [fixtures/](fixtures/) |

## What the audit found

1. **The architecture in the spec holds, with one storage correction.** External facts must not go into the synced document. `web.*` keys are bucketed by their first two path segments (`leafBucket` in `src/sync-buckets.mjs`), so a namespace such as `web.connectedProjects` lands in one of 16 shared root buckets. A raw event cache there would inflate every sync of that bucket. Facts live in a device-local, account-scoped cache. The synced document holds only small user-owned state: project settings, note mappings and layout.
2. **Most of the harness is already portable.** `harness/protocol.mjs` has no imports and no I/O. `assess` takes plain GitHub REST shapes, and `overlaps`, `inbox` and `nextSteps` take the states it returns, so the REMONOOK/1 adapter can wrap them unchanged. Ownership state is recomputed from stored raw envelope comments on every reduce, never stored ([contracts](CONTRACTS.md#where-ownership-state-is-computed-normative)). `harness/desk.mjs` already accepts a `plan` option, but it imports `assignments.json` at module load. `harness/readiness.mjs` hard-codes `asta/integration` and two CI check names. `scripts/agents.mjs` uses the `gh` CLI and `child_process` and cannot be reused in the app.
3. **RN2 can be read without any network.** The Agent desk is a set of notes in a RemoNook account. `readTool` in `src/mcp-tools.mjs` produces the same `<!-- id=… v=… -->` Markdown that `desk()` parses. In the account that holds the desk, an RN2 adapter can therefore replay it from the local outline. There are two caveats. In-app reads must page using `structured.next_offset`, because `desk()`'s text guard misses truncation. And `desk()` returns task state only, not per-event records, until the harness exports them (F4).
4. **HARNESS/1 can't be validated here.** It isn't in this repository. `harness/README.md` credits DesiLore's work at commit `761625c`, which is outside this session's repository access. The adapter contract leaves its schema as a placeholder rather than guess it.
5. **The private Agent Desk is still unreadable from cloud sessions.** On 2026-12-14 the RemoNook connector returned only `{"revision":8188,"count":5}` for a search and `count: 22` for the top level, with no bullet text. This audit says nothing about what the desk holds. Any desk ACK or CLAIM for this work is Pending.
6. **There is no protected-field concept for bullets.** Nothing on `main` stops a user from editing an imported value. The closest precedent is `applyPreviewTraits` in `src/traits-block.mjs`, which fills only empty Traits. Slice 1 adopts that rule: refresh never overwrites text the user changed.
7. **Several reused surfaces are not in production.** Canvas (`canvasEnabled` in `src/main.tsx:249`), Supertags (`supertagsAvailable` in `src/Supertags.tsx:14`), Traits views, Dashboard and Sync v3 are staging-first. Production still runs sync v2. Connected Projects inherits those gates.
8. **A new dashboard widget kind is a sync hazard.** `validateDashboard` (`src/dashboard.mjs:145`) throws for any kind missing from its catalog. It runs on the Worker (`cloud/sync-v2.mjs`, and `cloud/sync-v3.mjs` through `src/sync-checks.mjs` `checkRoot`) and on every client. A widget saved before the Worker and all clients know the kind would be refused, or would break older builds. Slice 1 therefore uses a Settings panel and writes nothing synced (ADR, decision 10).
9. **The coordinator name is hard-coded.** `applyEvent` accepts ASSIGN only from `asta/integration`, and `readiness()` expects that identity and the check names `build-and-test` and `project-log`. That is fine for RemoNook, but another project needs these parameterized (F4).
10. **A precedent for the connector exists.** `cloud/google-tasks.mjs` and `cloud/google-tasks.sql` already provide sealed, versioned per-account credentials in D1 outside workspace documents, bounded JSON reads, timeouts, `redirect:'manual'`, revocation handling and operation receipts. The Slice 2 GitHub route should copy that shape.

## Independent review

The [review on PR 225](https://github.com/renx777/remonook/pull/225#issuecomment-7701553210) confirmed the central claims and the fixture oracle. Its blocking item is now fixed: CONTRACTS.md defines where ownership state is computed and what raw data the device keeps. Should-fix items 2–9 and the nits are applied across the ADR, CONTRACTS, SECURITY, TESTING, UX and SLICE-1-SCOPE. Its proposals, F12 and the RN2 option for F2, are recorded below and left for ren.

## Recommended path

Slice 1 is pure adapters, a reducer, synthetic fixtures and a read-only Settings panel, behind a non-production flag. It needs no note materialization, Worker, schema or sync changes, and no synced writes ([scope](SLICE-1-SCOPE.md)). Sync stabilization and the Pages concurrent-edit blocker ([PR 220](https://github.com/renx777/remonook/pull/220)) keep priority. Slice 1 touches none of their paths.

## Founder decisions

F2, F12 and F13 are decided. The rest are open. [Slice 2 scope](SLICE-2-SCOPE.md) lists which of them it needs.

| # | Decision | Recommendation | Blocks |
| --- | --- | --- | --- |
| F1 | Name and entry point | "Connected Projects". A Settings panel in Slice 1, then a Dashboard widget once validation is forward-compatible, then a Notes project root. No new tab | Slice 1 UI copy |
| F2 | First structured adapter | **Decided 2026-12-14: RN2 is the first live adapter.** ren approved this recommendation. Reasons: the review found no REMONOOK/1 envelopes in `renx777/remonook` (internal coordination goes to the private desk by default), and RN2 can be read in-app with no network. REMONOOK/1 stays implemented offline for fixtures and later repositories. HARNESS/1 is still blocked on F3 | — |
| F3 | HARNESS/1 canonical source | Provide the protocol document or a pinned commit and fixtures that may be published, or defer the adapter | HARNESS/1 adapter |
| F4 | Harness refactor ownership | Let integration (`harness/` is in its roster scope) parameterize the coordinator identity and check names in `readiness.mjs`/`desk.mjs`. Until then Slice 1 imports `protocol.mjs` read-only | Slice 3 readiness reuse |
| F5 | RN2 scope | Opt-in, same-account only, read from the local outline. Never mirrored to GitHub or another account. The desk lives in the confirmed **test** account, so in-app RN2 works only while signed in to that account. Decide whether that is acceptable or the desk should move | RN2 adapter |
| F6 | Storage and retention | Device-local fact cache (IndexedDB), 30-day event window, cleared on disconnect. Synced state limited to settings, mappings and layout | Slice 2 |
| F7 | GitHub App ownership and permissions | One owner-controlled App, selected repositories only, read permissions listed in [SECURITY.md](SECURITY.md). No write permissions | Slice 2 |
| F8 | Live pilot authorization | Which repository, which account and environment (staging only), and consent to cache private repository text on devices | Slice 2 |
| F9 | Update cadence and quotas | Manual refresh only until Slice 5. Webhooks need a separate approval because they need a public route and Worker deployment | Slice 5 |
| F10 | AI summaries and write-back | Not planned before Slice 6. Each needs its own approval | Slice 6 |
| F11 | Implementer and independent reviewer | Name both. AGENTS.md "Merging" says a PR "needs passing CI and a review by a different tool or person than the author where possible". Decide whether a second Claude session counts, or whether a person or Codex should also review | Slice 1 merge |
| F12 | Accept that Slice 1 reuses none of the listed PKM surfaces | **Decided 2026-12-14: accepted.** ren accepted that Slice 1 reuses no PKM surfaces (notes, Traits, Collections, Calendar, Canvas, mind maps). PKM integration starts in a later slice, after the live source is reliable | — |
| F13 | Which environment holds the confirmed test account and its Agent desk | **Answered 2026-12-14: staging.** ren: "we are doing everything for staging now". Slice 2 targets staging only. Before acceptance, a signed-in staging check must confirm that the Agent desk actually exists in the staging test account. If it turns out to be in production, this decision reopens | — |

## Dependencies

- **Sync stabilization and PR 220** keep priority. No Slice 1 path overlaps them. All four open coordination PRs (220, 223, 224 and this one) touch `docs/project/HANDOVER.md`. Each adds its own dated section, so preserve every section when integrating.
- **Integration owner (`asta/integration`)** owns `harness/` and `scripts/agents.mjs` per `harness/assignments.json`. Slice 1 adds no edits there.
- **Shared entry points:** Slice 1 needs a one-row edit to `src/SettingsLayout.tsx` and a lazy render line in `src/main.tsx`. Stale open PRs 111, 114, 140, 178 and 179 also edit `src/main.tsx`. Coordinate with integration before starting.
- **Sync owner:** must review three things before they ship: a forward-compatible `validateDashboard` change (it must reach every client, not just the Worker; ADR decision 10), the `web.connectedProjects` validator and size cap, and where NoteMappings live (on the note's own row, or a `PER_ROW` addition).
- **Staging-only foundations** (Canvas, Supertags, Traits views, Sync v3) must reach production before any Connected Projects production release that depends on them.
- **Agent desk visibility from cloud:** desk-based ACK, CLAIM and readiness checks need a session that can read bullet text, such as the owner's desktop connector.
