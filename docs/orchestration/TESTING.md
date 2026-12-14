# Testing and implementation strategy

## Principles

- **Pure first.** Adapters and the reducer are tested in Node (`node --test`) with fixtures, before any UI exists.
- **Reuse the existing harness tests as the oracle.** `tests/agent-harness.test.mjs` and `tests/agent-desk.test.mjs` already define REMONOOK/1 and RN2 behaviour. The adapters must give the same answers on the same inputs.
- **Re-run only what a change affects** (see the targeted list per slice). Run the whole suite before a handoff, when CI requires it, or when shared files change.
- **Separate measured from assumed.** Every record lists the exact SHA, commands, results and gaps (AGENTS.md "Project memory").

## Baseline taken for this audit

| Command | Result |
| --- | --- |
| `node --test tests/agent-harness.test.mjs tests/agent-desk.test.mjs tests/agent-harness-cli.test.mjs` at `d7d86c9` (Node 22.23.5) | 16 passed, 0 failed |
| RemoNook connector `search "Agent desk"` and `list_pages` | Counts only (`count:5`, `count:22`). Desk text unreadable from the cloud |
| `https://staging.remonook.com/staging-source.json` | `{"branch":"main","commit":"d7d86c9…","release":"2026-11-14.1"}` |

CI (`.github/workflows/ci.yml`) and `harness/START.md` use Node 24. This cloud container has Node 22, so Slice 1 code must run on both, or tests must run in CI only.

## Test matrix by layer

| Layer | New tests (Slice) | Must cover |
| --- | --- | --- |
| Adapter unit | `tests/connected-adapters.test.mjs` (1) | Strict envelopes. Unknown, malformed and edited events. Wrong thread. Missing or short SHA. ACK compared with TAKEOVER. Self-declared identity. Non-member author. Duplicate and reordered comments. Generic fallback. HARNESS/1 reports `unsupported` |
| Parity with harness | same file (1) | For each `tests/agent-harness.test.mjs` scenario, normalized task state equals `assess()` output |
| Reducer | `tests/connected-reducer.test.mjs` (1) | Deterministic replay (shuffle). Stable warning keys. Stale review on superseded head. Unknown compared with zero counts. Milestone denominators. UTC compared with local day buckets |
| Security | `tests/connected-security.test.mjs` (1) | Hostile HTML, scripts and links render inert. Link builder only emits `https://github.com/…`. Size caps. `guardPublication` over every fixture |
| Fact store | `tests/connected-store.test.mjs` (1) | Account-scoped keys. Upsert by `sourceId` plus `revision`. Clear-on-remove. Bounded window. Uses `fake-indexeddb`, already a dev dependency |
| UI | `tests/connected-panel-app.test.mjs` (1) | Panel hidden in production config. Synthetic badge. Loading, empty, partial and stale states. Keyboard tab order. No writes to the workspace document (assert revision unchanged) |
| Mock transport | `tests/connected-github.test.mjs` (2) | Pagination, partial failure, 304, 401, 403, 404, 429 and secondary limits, token expiry, rename, transfer, revoke, two-account isolation |
| Sync | existing `tests/sync-v3.test.mjs`, `tests/sync-buckets.test.mjs`, `scripts/e2e-sync.mjs` (2+) | Only once `web.connectedProjects` is written: concurrent edits with refresh, tombstones, no resurrection, device-only isolation |
| Webhooks | `tests/connected-webhooks.test.mjs` (5) | Signature, replay, duplicate, out-of-order, missed delivery recovered by reconciliation |

**Existing suites to re-run when their files are touched:**

| Files touched | Suites |
| --- | --- |
| `src/SettingsLayout.tsx` and `src/main.tsx` (Slice 1) | `tests/app.test.mjs`, `tests/tag-settings-app.test.mjs`, `tests/typing-app.test.mjs` |
| Dashboard (Slice 1b) | `tests/dashboard.test.mjs`, `tests/dashboard-app.test.mjs`, `tests/sync-v3.test.mjs` |
| Promotion (Slice 3) | `tests/traits-block.test.mjs`, `tests/supertags.test.mjs`, `tests/note-metadata.test.mjs` |
| Canvas (Slice 4) | `tests/json-canvas.test.mjs` |

Always run `node scripts/check-project-log.mjs origin/main`.

**Performance:** reuse `scripts/e2e-interaction-performance.mjs` (owned by sol/performance). Opening the panel must not regress typing or startup budgets. The reducer is measured on a 5,000-event synthetic fixture (target under 50 ms on the CI runner, advisory).

**Devices:** Android, Windows, macOS and iPad staging builds need a signed-in check before any parity claim (AGENTS.md "Native apps"). Slice 1 is web-only.

## Implementation order

1. **Slice 1a (pure):** `src/connected/model.mjs`, `adapters/{generic,remonook1,rn2,harness1}.mjs`, `reducer.mjs`, `fixtures.mjs`, and tests. No UI and no shared files touched.
2. **Slice 1b (panel):** lazy `src/ConnectedProjects.tsx` plus device-local store, one Settings panel entry, flag. Touches `src/SettingsLayout.tsx` and a lazy line in `src/main.tsx`, coordinated with integration.
3. **Slice 1c (widget, optional):** only after a separately reviewed, forward-compatible `validateDashboard` change is deployed Worker-first.
4. **Slices 2–6** as in spec §7, each with its own approval gate.

## Risk register

| ID | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | Adding a dashboard widget kind breaks dashboard validation on the server or on older clients (`validateDashboard` throws on unknown kinds) | High if attempted | High (sync rejection) | ADR decision 10. Slice 1 uses a Settings panel |
| R2 | Fact cache in `web.*` inflates a shared root bucket | Medium | High | ADR decision 3. Facts stay device-local |
| R3 | Sync regressions while stabilization is open | Medium | High | Slice 1 writes nothing synced. Sync tests gate Slice 2 |
| R4 | `src/main.tsx` contention (touched by open PRs 111, 114, 140, 178 and 179) | High | Low | Two-line lazy insertion. Rebase at start. Integration coordinates |
| R5 | HARNESS/1 semantics guessed wrong | High without source | Medium | `unsupported` until F3 |
| R6 | Alias impersonation mistaken for identity | Medium | Medium | "Declared as" wording. `author_association`. No approvals inferred |
| R7 | `desk.mjs` JSON import attribute (`with {type:'json'}`) not bundled by the current Vite build | Unknown | Low | Verify in Slice 1a with `npm run build`. Otherwise pass the plan explicitly from a wrapper that never imports `desk.mjs` at top level |
| R8 | Staging-only foundations (Canvas, Supertags, Traits views, Sync v3) delay production | Certain | Medium | Production release of Connected Projects waits on those releases |
| R9 | Misleading metrics (counts read as productivity) | Medium | Medium | Unknown compared with zero, coverage denominators, copy that says "events", not "work" |
| R10 | Private repository text cached on shared devices | Medium | High | Consent, window, clear-on-disconnect (F6, F8) |
| R11 | Rate limits on large repositories | Medium | Medium | Bounded backfill (30–90 days), conditional requests, manual refresh |
| R12 | Agent desk unreadable from cloud sessions | Certain today | Medium | RN2 adapter runs in-app in the owner's account. Cloud sessions report desk status as Pending |
