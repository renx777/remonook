# 2026-12-14-connected-projects-slice1

## Scope
Connected Projects Slice 1, a read-only preview, on `claude/connected-projects-slice1`. It is stacked on the Slice 0 docs branch `claude/project-thread-em8nby` ([PR 225](https://github.com/renx777/remonook/pull/225)), which is based on `main` `d7d86c9`. The owner asked to start Slice 1 on 2026-12-14. It is staging and local builds only: no credentials, network, Worker, schema or sync changes, and no writes to the account. [Feature record](../features/connected-projects.md).

## Cases
- Show a synthetic project parsed by the real adapters, with honest warnings: handoff awaiting takeover, head changed, unanswered question, and unauthorized, edited, malformed or rejected messages. Each links to its source.
- Hostile repository text stays plain context.
- A HARNESS/1 repository falls back to the generic view with an "unsupported" notice.
- The RN2 desk example shows task state.

## Decision
- **Protocol-neutral:** F2 was still open while this was built, so REMONOOK/1 and RN2 are both offline adapters. After the owner chose RN2 (F2, 2026-12-14), the panel opens on the desk example. Nothing else depended on the choice.
- **State is recomputed, not stored:** `reduce(facts, now)` recomputes protocol state on every call by running the unmodified `harness/protocol.mjs` `assess` and `harness/desk.mjs` `desk`. Only raw envelope comments are kept whole.
- **Production bundles:** the panel's dynamic import sits inside a `VITE_REMO_ENV` check, so production bundles leave it out.
- **Settings row:** `src/SettingsLayout.tsx` gains a gated row and a `connectedProjects` prop. `src/main.tsx` gains three short lines.
- **RN2 reads the outline:** the in-app RN2 path reads raw outline text because `read_page` escapes Markdown characters (new risk R15).
- **Rollback:** revert the branch. No stored data exists.

## Verification
- `node --test tests/connected-*.test.mjs`: 27 passed. This covers the fixture oracle, parity with `assess`, the validity table, shuffle and repeat determinism, staleness recomputed from `now`, open-PR-only head checks, RN2 paging over more than 400 bullets, read_page escaping, link and summary safety, no network, storage or clock use, and Settings gating.
- `npx tsc --noEmit`: passed.
- `npm run build` (local): passed. The `ConnectedProjects` chunk bundles `harness/desk.mjs`, which resolves R7.
- `npm test` after the build: 1,106 tests, all passed. Without a build, the six dist-dependent tests fail, as they do on `main`.
- A `vite build --mode production` with placeholder public config into a temporary folder emitted no `ConnectedProjects` chunk and no adapter or fixture code. Only the Settings row's label and search terms remain.
- Node 22.23.5 here; CI uses Node 24.
- Not run: staging deploy, signed-in or physical-device checks, screen reader.

## Follow-up
- Independent review of the PR (F11).
- F2 (RN2 first) and F12 (accepted) were decided on 2026-12-14. [Slice 2 proposal](../../orchestration/SLICE-2-SCOPE.md) targets staging (F13 answered).
- Slice 1.5: device-local fact store, inbox and context pack, milestones and checks. Live RN2 from the desk's own account is now Slice 2, which depends on F13, F5 and optionally F4.
- Harness owner: fix R15 for the connector-based desk workflow, and export per-event desk records (F4).
- Merge order: PR 225 first.

## Dashboard
Pending. The cloud RemoNook connector returns only counts, so the Change log can't be read or verified from here. Retry from a session that can read bullet text: search the change ID, append if absent, then read back.
