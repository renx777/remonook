# 2026-12-14-orchestration-slice0

## Scope
Connected Projects (GitHub-connected orchestration), Slice 0 audit and design. Documentation and synthetic fixtures only, on `claude/project-thread-em8nby` from `main` `d7d86c9613b5acc78dc68882ed43f19c593567b2`. The specification is on `docs/github-orchestration-plan` ([PR 224](https://github.com/renx777/remonook/pull/224)). The deliverables are indexed in [docs/orchestration](../../orchestration/README.md). No production implementation, credentials, Worker, schema or sync change.

## Cases
The owner wants RemoNook to observe agent coordination in GitHub and the private desk and to relate it to personal notes, while reusing existing surfaces. This record covers:

- a component reuse matrix with exact paths, tests and availability;
- an ADR;
- normalized data and adapter contracts, plus a review of HARNESS/1, REMONOOK/1 and RN2;
- a UX proposal;
- a security and permissions assessment;
- a test strategy and risk register;
- the smallest Slice 1 scope;
- open founder decisions;
- synthetic fixtures with expected results.

## Decision
These are proposed, not accepted.

- Observe only. Each protocol's transport stays canonical.
- External facts stay in a device-local, account-scoped cache, never in `web.*`. `leafBucket` puts a whole `web` namespace into one of 16 shared root buckets.
- Adapters are pure ESM. REMONOOK/1 wraps `harness/protocol.mjs` `assess` unchanged. RN2 wraps `harness/desk.mjs` over `readTool` output in the desk's own account. HARNESS/1 stays `unsupported` until its canonical source is supplied.
- Slice 1 uses a gated Settings panel, not a dashboard widget. `validateDashboard` throws on unknown widget kinds on the Worker (`cloud/sync-v2.mjs`, and `src/sync-checks.mjs` for v3) and on clients, so a new kind needs a forward-compatible, Worker-first change first.
- Live GitHub access, from Slice 2, uses an owner-controlled GitHub App with read-only, selected-repository permissions, server-side only, modelled on `cloud/google-tasks.mjs`.

## Verification
- `node --test tests/agent-harness.test.mjs tests/agent-desk.test.mjs tests/agent-harness-cli.test.mjs`: 16 passed (Node 22.23.5; CI uses Node 24).
- Both fixtures replayed through the unmodified `assess`, `inbox` and `desk`. The results are recorded in [fixtures/README.md](../../orchestration/fixtures/README.md), and `guardPublication` passes on both files.
- The live staging marker matched `main` `d7d86c9` (release 2026-11-14.1).
- Open PRs 220, 223 and 224 were checked. Only `docs/project/HANDOVER.md` overlaps, as a separate dated section.
- Every file path cited in the reuse matrix was checked to exist at the baseline.
- GitHub App token facts were checked in GitHub Docs on 2026-12-14.
- Not run: app, UI, build or device tests (no code changed).
- The private Agent Desk could not be read: the cloud RemoNook connector returned counts only. Its contents are not described.

- **Independent review on PR 225** (2026-12-14). It confirmed the central claims and replayed the fixture oracle exactly. Its blocking item is fixed: CONTRACTS.md now defines that ownership state is recomputed in `reduce` from stored raw envelope comments (full body, at most 6,000 characters) and never stored. Should-fix items 2–9 and the nits are applied:
  - the dashboard hazard reaches workspace load on older clients;
  - RN2 truncation via `structured.next_offset`, and `desk()` returns task state only;
  - a `rejected` validity for protocol conflicts;
  - a smaller synced settings cap, with NoteMappings moved off the shared bucket;
  - production bundle gating;
  - Slice naming and a smaller Slice 1;
  - separate GitHub Apps, the user-to-server binding token, and an `author_association` pre-live test.
- F12 is added and the RN2 option is added to F2, both left for the owner.

- **Owner decisions** (2026-12-14, 14:57 UTC). F2: RN2 is the first live adapter. F12: accepted that Slice 1 reuses no PKM surfaces. Both are recorded in the index and in DECISIONS.md.
- **[Slice 2 scope](../../orchestration/SLICE-2-SCOPE.md) drafted:** live RN2, read in-app, read-only. It raises the new decision F13 (which environment holds the desk account).
- **F13 answered** (2026-12-14, 15:04 UTC): everything targets staging for now, so Slice 2 runs on staging. Whether the desk is in the staging test account will be confirmed in the first signed-in check.

## Follow-up
- Independent review of Slice 0 by a different tool or person.
- Open owner decisions in [the index](../../orchestration/README.md#founder-decisions). Slice 2 needs F5 and F11 and the owner's go-ahead.
- Slice 1 starts only after review and an explicit go, with a named implementer and reviewer.
- Sync stabilization and PR 220 keep priority.

## Dashboard
Pending. The RemoNook connector in this cloud session returns only counts, so the Change log and Agent desk can't be read or verified. Retry from a session that can read bullet text: search the change ID, append if absent, then read back.
