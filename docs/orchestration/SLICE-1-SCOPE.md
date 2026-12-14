# Smallest viable vertical slice (proposed Slice 1)

**Not authorized.** This is the scope proposed for review. Slice 1 starts only after the owner accepts Slice 0, decides F1, F2 and F11, and names an implementer and an independent reviewer.

## Goal

Show, in a staging build, a synthetic multi-agent project parsed by real adapters, with honest warnings and source links. Nothing is written to the account and nothing touches the network.

## In scope

| Item | Files (new unless marked) | Notes |
| --- | --- | --- |
| Normalized model and validators | `src/connected/model.mjs` | Types from [CONTRACTS.md](CONTRACTS.md) as JSDoc plus runtime validators |
| Generic GitHub adapter | `src/connected/adapters/generic.mjs` | Issues, PRs, reviews, milestones, checks from fixture pages |
| REMONOOK/1 adapter | `src/connected/adapters/remonook1.mjs` | Wraps `harness/protocol.mjs` `assess`, `overlaps`, `inbox`. **No edits to `harness/`** |
| HARNESS/1 placeholder | `src/connected/adapters/harness1.mjs` | `detect` returns evidence. `normalize` returns `unsupported` |
| Reducer | `src/connected/reducer.mjs` | Warnings, milestone coverage, inbox, freshness |
| Fixture transport | `src/connected/fixtures.mjs` reading `docs/orchestration/fixtures/*.json` at build time | Synthetic only, labelled |
| Device-local store | `src/connected/store.ts` | IndexedDB per `accountLocalKey`. Dismiss and read state only |
| Panel | `src/ConnectedProjects.tsx`, `src/connected-projects.css` | Overview, Attention and Inbox tabs, context-pack preview and copy |
| Settings entry | **edit** `src/SettingsLayout.tsx` (one panel row, gated like `supertags`), **edit** `src/main.tsx` (one lazy render line beside `SupertagConfig`) | Flag `connectedProjectsAvailable = import.meta.env.VITE_REMO_ENV !== 'production'` |
| Tests | `tests/connected-*.test.mjs` | Listed in [TESTING.md](TESTING.md) |
| Records | `docs/project/changes/<date>-connected-projects-slice1.md`, HANDOVER section, feature record `docs/project/features/connected-projects.md` | Per PROJECT.md |

## Out of scope

- GitHub network access, credentials, Worker or D1 changes.
- Any write to the synced document: no `web.connectedProjects` and no dashboard widget.
- Note promotion, templates, Supertags, Calendar, trackers and Canvas.
- The RN2 adapter. It needs F5 and an in-app read of the desk's own account. It is the first candidate for Slice 1.5 because it needs no network.
- Edits to `harness/`, `scripts/agents.mjs`, Pages files, sync files, `package.json` or workflows.

## Acceptance

1. All new tests pass. Existing harness tests stay at 16 of 16.
2. The REMONOOK/1 parity test matches `assess()` on every scenario in `tests/agent-harness.test.mjs`.
3. Loading the same fixtures twice, or in shuffled order, gives identical state.
4. Malformed, edited, unauthorized and unknown-protocol fixtures show as flagged context, never as valid events.
5. A production build has no panel: build `build:production` (or its test harness) and grep the bundle.
6. Opening the panel leaves the workspace `revision` unchanged, and the device-only e2e shows no requests.
7. `npm test`, `npm run check` and `node scripts/check-project-log.mjs origin/main` pass. CI is green.
8. The independent reviewer approves on the exact head SHA.

## Estimate

Planning figure only: 2–3 focused days for 1a and 1b together. No delivery date.
