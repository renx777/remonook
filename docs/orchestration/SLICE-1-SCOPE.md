# Smallest viable vertical slice (Slice 1)

**Status:** implemented on `claude/connected-projects-slice1` after ren asked to start Slice 1 (2026-12-14). F2 and F12 were still open while it was built, so the adapters are protocol-neutral: REMONOOK/1 and RN2 both run offline over synthetic fixtures. On 2026-12-14 the owner chose RN2 as the first live adapter (F2) and accepted F12. The panel now opens on the desk example, and [Slice 2](SLICE-2-SCOPE.md) proposes the live desk. See [as built](#as-built).

Revised after the [independent review on PR 225](https://github.com/renx777/remonook/pull/225#issuecomment-7701553210), which cut it to the minimum that proves adapter → reducer → surface. Naming used everywhere: **Slice 1** is the pure modules plus the read-only panel. **Slice 1.5** is what was cut. **Slice 3** is the first PKM integration.

## Goal

Show, in staging and local builds, a synthetic project parsed by the real adapters, with honest warnings and source links. Nothing is stored, nothing is written to the account, and nothing touches the network.

## In scope

| Item | Files (new unless marked) | Notes |
| --- | --- | --- |
| Normalized model and validators | `src/connected/model.mjs` | Types from [CONTRACTS.md](CONTRACTS.md) as JSDoc, runtime validators, the `RawEnvelope` boundary |
| REMONOOK/1 adapter | `src/connected/adapters/remonook1.mjs` | Calls `harness/protocol.mjs` `assess`, `overlaps` and `inbox` inside `reduce`. Implements the validity table, including `rejected`. **No edits to `harness/`** |
| Generic GitHub adapter (narrow) | `src/connected/adapters/generic.mjs` | Issues (excluding PR duplicates), PRs and plain comments only |
| HARNESS/1 placeholder | `src/connected/adapters/harness1.mjs` | `detect` returns evidence. `normalize` returns `unsupported` |
| Reducer | `src/connected/reducer.mjs` | `reduce(facts, now)`: rebuilds protocol state from scratch each call, plus warnings and freshness |
| Fixture source | `src/connected/fixtures.mjs` importing `docs/orchestration/fixtures/example-repo.json` | Read directly, not stored. Labelled synthetic |
| Panel | `src/ConnectedProjects.tsx`, `src/connected-projects.css` | Two tabs: **Overview** and **Attention**. Read-only |
| Settings entry | **edit** `src/SettingsLayout.tsx`: one gated row plus a new `connectedProjects` prop, like `supertags`. **edit** `src/main.tsx`: pass the prop, and one render line whose dynamic import sits inside `if (import.meta.env.VITE_REMO_ENV !== 'production')` | The import is placed so Rollup removes it from production builds (ADR decision 7) |
| Tests | `tests/connected-adapters.test.mjs`, `tests/connected-reducer.test.mjs`, `tests/connected-security.test.mjs`, `tests/connected-panel-app.test.mjs` | See [TESTING.md](TESTING.md) |
| Records | `docs/project/changes/<date>-connected-projects-slice1.md`, HANDOVER section, `docs/project/features/connected-projects.md` | Per PROJECT.md |

## Moved to Slice 1.5 (each small, each after Slice 1 is reviewed)

- The device-local fact store (IndexedDB, raw envelopes, dismiss and read state) and its `fake-indexeddb` tests.
- Inbox tab and alias picker. Context-pack preview and copy.
- Milestones and check runs in the generic adapter (`stale-review`, `check-failed`, milestone coverage).
- RN2 adapter: an in-app complete-snapshot builder plus `desk()`, task state only until the harness exports events (F4, F5). RN2 was chosen for F2. The live version is proposed in [Slice 2](SLICE-2-SCOPE.md).
- Dashboard widget, only after forward-compatible dashboard validation has reached every client (ADR decision 10).

## Out of scope

- GitHub network access, credentials, Worker or D1 changes.
- Any write to the synced document.
- Note promotion, templates, Supertags, Calendar, trackers and Canvas (Slice 3 or later; see F12).
- Edits to `harness/`, `scripts/agents.mjs`, Pages files, sync files, `package.json` or workflows.

## Acceptance

1. All new tests pass, and the existing harness tests stay at 16 of 16.
2. The REMONOOK/1 parity test matches `assess()` on every scenario in `tests/agent-harness.test.mjs`. The validity-mapping table is pinned by a test.
3. Shuffled fixtures, and two `reduce` calls in a row, give identical state. This also guards against `overlaps()` appending warnings twice.
4. Malformed, edited, unauthorized, rejected and unknown-protocol fixtures show as flagged context, never as valid events.
5. **Production bundle:** after `npm run build:production` (or its test harness), no chunk contains the panel's module. If that can't be achieved, the criterion becomes "unreachable in production", recorded as a known gap.
6. Opening the panel leaves the workspace `revision` unchanged and makes no network requests.
7. `npm test`, `npm run check` and `node scripts/check-project-log.mjs origin/main` pass. CI is green on Node 24.
8. The independent reviewer approves the exact head SHA.

## Estimate

Planning figure only: about 2 focused days for Slice 1. No delivery date.

## As built

The scope above, with these differences:

- **RN2 is included as an offline adapter** (`src/connected/adapters/rn2.mjs`), next to REMONOOK/1. This kept either one ready to become the first live adapter without rework. RN2 was then chosen (F2). It shows task state only. `deskFromOutline` reads raw bullet text, avoiding `read_page`'s paging (R13) and Markdown escaping (R15). `readDesk` and `deskSnapshot` handle the connector path.
- **Shared mapping:** `src/connected/adapters/claims.mjs` translates harness task state to warnings for both protocols.
- **Panel:** an Example picker (desk first, since F2 chose RN2) and a Protocol picker. The repository example defaults to the adapter that detection ranks first. It writes nothing; the app test asserts no `fetch` and no `localStorage` writes.
- **Production bundle:** a `vite build --mode production` with placeholder public config emitted no `ConnectedProjects` chunk, and no adapter or fixture code appears in any asset. The one string left is the Settings row's label and search terms in `SettingsLayout`, which is filtered out because `connectedProjects` is false.
- **Tests:** `tests/connected-adapters.test.mjs`, `tests/connected-reducer.test.mjs`, `tests/connected-security.test.mjs` and `tests/connected-panel-app.test.mjs` (27 tests). The panel test bundles its components with esbuild inside the test, so `scripts/prepare-tests.mjs` is unchanged.
