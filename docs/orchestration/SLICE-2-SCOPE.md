# Slice 2 scope proposal · live RN2 desk (read-only)

**Status:** approved by the owner on 2026-12-14 and built (see [As built](#as-built)). The proposal below is unchanged. It follows decision F2 (RN2 is the first live adapter, decided 2026-12-14) and builds on Slice 1 ([PR 226](https://github.com/renx777/remonook/pull/226)).

## Goal

In the account that holds the Agent desk, the Connected Projects panel reads the real **RemoNook Development → Agent desk → Session messages** outline and shows live task state and warnings: assignments, claims, handoffs awaiting takeover, rejected or malformed events and stale checkpoints. It stays read-only, needs no network and stores nothing new.

This replaces the spec's original Slice 2 (read-only GitHub through a GitHub App). That work moves later and becomes optional for RN2 (see "PR head verification").

## Why this is small

- The desk is ordinary notes in the signed-in account, already on the device and kept current by normal sync.
- `deskFromOutline` (Slice 1) builds the exact snapshot `desk()` expects from raw bullet text. That avoids `read_page` paging (R13) and Markdown escaping (R15).
- `desk()` and `applyEvent` already implement RN2 ownership. The bundled `harness/assignments.json` is the right roster, because RemoNook is observing itself.
- No Worker, D1, schema, credential or sync change.

## In scope

| Item | Files | Notes |
| --- | --- | --- |
| Live desk source | `src/connected/sources/desk-outline.mjs` (new) | Finds candidate bullets titled `Session messages` or `Agent desk` in the current workspace. Builds the snapshot with `deskFromOutline`. Pure |
| Desk choice | `src/ConnectedProjects.tsx` | The user picks the desk bullet once. The choice is stored device-local with `accountLocalKey('remo-connected-desk')`, never synced. The synthetic examples remain, clearly labelled |
| Workspace input | **edit** `src/main.tsx` | Pass the current workspace `doc` (read-only) to the panel. One prop. The panel never calls `save` or `commit` |
| Live reduce | `src/connected/reducer.mjs` | `reduce` is memoized on the workspace revision. `now` comes from a one-minute ticker, so staleness advances on screen |
| Freshness | panel | Shows the time of the last local change to the desk and whether this device has unsynced edits pending (using the existing sync status, if exposed without new state). Never shows "live presence" |
| Per-event records | **harness PR, owned by integration (F4)** | Smallest change: `desk()` also returns `events` per row (bullet ID, kind, from, to, at, reply, pr, head), or exports `decode`. With it, the panel gets an Inbox and a Recent list. Without it, Slice 2 ships task state only |
| R15 fix for the connector path | **harness PR (F4)**, optional | Teach the snapshot reader to unescape `\*`, `\_` and `` \` `` inside RN2 lines, or document reading the outline instead |
| Tests | `tests/connected-desk-live.test.mjs` (new) | A synthetic desk in a workspace document; desk choice not synced; no writes (revision unchanged); large desk; unregistered threads ignored; deleted desk bullet; second account sees nothing |

## Out of scope

- Any write to the desk: no drafting, sending or acknowledging events from the panel. `deskDraft` and the connector workflow stay as they are.
- GitHub network access, a GitHub App, credentials, Worker or D1 changes.
- PKM surfaces (F12 accepted: later slice).
- Dashboard widget (still blocked by ADR decision 10).
- Production release.

## PR head verification

`desk()` reports "PR head unverified" without live GitHub data. Options:

| Option | Needs | Recommendation |
| --- | --- | --- |
| (a) Leave unverified and say so | Nothing | **Slice 2 default.** The warning already explains it |
| (b) Owner-controlled GitHub App through the Worker, read-only, selected repositories | F7, F8, Worker deployment approval, new D1 tables, separate staging and production Apps | A later slice (renumbered Slice 3), shared with the generic GitHub adapter |
| (c) Unauthenticated public GitHub API from the browser | Nothing secret, but 60 requests per hour per IP, a CSP change, and only public repositories | Not recommended: unreliable, and it doesn't carry over to private repositories |

## Decisions Slice 2 still needs

| # | Decision | Why Slice 2 needs it | Blocking? |
| --- | --- | --- | --- |
| **F13** | Which environment holds the confirmed test account and its desk | **Answered 2026-12-14: staging.** Everything runs on staging for now, so the gated preview can reach the desk with no production release. Verify on a signed-in staging device that the desk is there before acceptance | No longer blocking |
| F5 | RN2 scope: same-account only, opt-in, never mirrored | The panel only works while signed in to the desk's account. Confirm that's acceptable, or move the desk | Yes |
| F4 | Harness owner for the `desk()` events export and the R15 fix | Inbox and Recent lists need per-event records | No: Slice 2 can ship task state only |
| F11 | Implementer and independent reviewer | Review rule in AGENTS.md "Merging" | Yes, before merge |
| F6 | Retention | Slice 2 stores only the device-local desk choice. Confirm nothing else should persist | No |
| F7 | GitHub App owner and permissions | Only for option (b), PR head verification | No for Slice 2 |
| F8 | Pilot repository and consent | Only for option (b) or the generic GitHub adapter | No for Slice 2 |
| F1 | Name and entry point | Moves the panel from "preview" toward a named feature | No |
| F9 and F10 | Cadence, webhooks, AI, write-back | Not relevant to an in-app read | No |

## Acceptance

1. Signed in to the desk's account, the panel shows the same task statuses and warnings as `node scripts/agents.mjs desk` on a complete export of the same desk, apart from known R15 differences, which the outline path fixes.
2. Choosing a desk writes nothing to the synced document (revision unchanged). The choice survives reload on that device only.
3. Edits to the desk elsewhere (on another device, or by an agent through MCP) appear after sync without reloading the panel.
4. No network requests from the panel. A production bundle contains no panel code (unless F13 leads to an approved production release).
5. The full suite and CI pass, and the independent reviewer approves the head SHA.
6. Before release: a staging check on a signed-in device against a disposable copy of a desk, not the real one, unless the owner approves reading the real desk.

## Risks

| Risk | Mitigation |
| --- | --- |
| The desk lives in an environment the panel can't reach (F13) | F13 answered (staging). Confirm the desk exists in the staging test account during the first signed-in check. Don't build a workaround that copies desk data between environments (AGENTS.md: parity never means copying user data) |
| The roster drifts from the bundled `assignments.json` | Show the roster version in use. A warning appears when the desk names a change ID missing from the roster (already "No valid assignment") |
| Large desk slows the Settings dialog | `deskFromOutline` is one tree walk. Memoize by revision, and measure on a 5,000-event synthetic desk |
| Private desk text shown on a shared screen | Opt-in, inside Settings only, with the same plain-text rendering as Slice 1 |

## Estimate

Planning figure only: 1–2 focused days without the harness export, plus a small harness PR for the export. No delivery date.

## As built

Built on `claude/connected-projects-slice2` ([change record](../project/changes/2026-12-14-connected-projects-slice2.md)).

- Done: live desk source, desk choice stored device-local, one read-only prop from `src/main.tsx`, one-minute clock, honest errors, Trash handling, a 5,000-event desk test, no network, production bundle excludes the panel.
- Task state only: Inbox and Recent lists wait for F4.
- Differences from the proposal: instead of a revision number, the desk is replayed only when one of its own bullets changes (compared by identity), after one linear scan per workspace change. The freshness line shows when this device read the desk; sync status isn't shown, because it isn't exposed without new state. The two-account check moves to the signed-in staging check.
- Acceptance 1, 3 and 6 still need a signed-in staging device. Acceptance 5 needs the independent review.
