# 2026-12-14-connected-projects-slice2

## Scope
Connected Projects Slice 2, the live Agent desk read in the app, on `claude/connected-projects-slice2`. It is stacked on Slice 1 (`claude/connected-projects-slice1`, [PR 226](https://github.com/renx777/remonook/pull/226)), which is stacked on [PR 225](https://github.com/renx777/remonook/pull/225). The owner approved building it on 2026-12-14 per the [Slice 2 scope](../../orchestration/SLICE-2-SCOPE.md): same account only (F5), read-only, staging and local builds only (F13). No credentials, network, GitHub App, Worker, schema or sync changes. [Feature record](../features/connected-projects.md).

## Cases
- Signed in to the account that holds the desk, open **Settings → Integrations → Connected Projects**. The panel opens on **Your Agent desk** and shows task state and warnings replayed from the real outline.
- The desk is found by title ("Session messages" or "Agent desk", simple formatting ignored). A desk inside another desk (the usual Agent desk → Session messages layout) counts once, so the usual layout opens with no choice. With separate desks, a **Desk** picker appears and the choice is kept on this device only. With none, the panel says so and the synthetic examples remain.
- New desk events from another device or an agent through MCP appear without reloading. Staleness advances on a one-minute clock.
- A desk in Trash, a missing bullet or the wrong bullet gives a plain error instead of a guess.

## Decision
- **Source:** `src/connected/sources/desk-outline.mjs` (`findDesks`, `liveDeskFacts`) reads the current workspace's bullets with the Slice 1 `deskFromOutline`, so `read_page` paging (R13) and escaping (R15) don't apply. The bundled `harness/assignments.json` is the roster, since RemoNook observes itself.
- **Read-only:** `src/main.tsx` passes the workspace bullets to the panel as one prop. The panel never calls save or commit. The only thing stored is the device-local desk choice under `accountLocalKey('remo-connected-desk')`, which is never synced.
- **Cost per edit:** the panel scans the workspace once per change (`scanWorkspace`, no sorting) and replays the desk only when one of the desk's own bullets or the minute clock changes (`createDeskReader`). Measured here with 5,000 desk events and 100,000 other bullets: about 230 ms on first open and about 55 ms for an unrelated edit, down from roughly 300 ms per edit in the review's probe.
- **Per-event Inbox and Recent lists** wait for the harness owner (F4). Slice 2 shows task state only, as scoped.
- **PR heads** stay "unverified" (option a in the scope).
- **Not built:** the freshness line shows when this device last checked the desk, not the time of the last synced change or pending edits; no sync status is exposed without new state. A two-account test is left to the signed-in staging check.
- **Rollback:** revert the branch. The only stored value is the desk choice key, which is harmless if left behind.

## Verification
- `node --test tests/connected-*.test.mjs`: 34 passed. New: `tests/connected-desk-live.test.mjs` (finding desks, replay from either desk bullet, staleness from the clock, unregistered threads ignored, honest errors, Trash, notes unchanged, a 5,000-event desk under 3 seconds) and a panel test with a live desk (updates without reload, picker, only the choice stored, no network). The two panel tests now check stored keys directly, because JSDOM's Storage ignored a patched `setItem`, which made Slice 1's "nothing stored" check pass without checking anything.
- Independent review (no blocking items; [228](https://github.com/renx777/remonook/pull/228#issuecomment-7704142673), [226](https://github.com/renx777/remonook/pull/226#issuecomment-7704143157)). Its three should-fixes are done: nested desks count once, edits outside the desk reuse the last replay (tested on a 100,000-bullet workspace), and the network and storage scan in `tests/connected-security.test.mjs` now covers every file under `src/connected/`. Nits taken: live error wording, "checked" time, and starting on the live desk once the workspace loads.
- `npx tsc --noEmit`: passed.
- `npm run build` then `npm test`: 1,113 tests, all passed.
- `vite build --mode production` with the example public config into a temporary folder: no panel chunk and none of the desk source strings.
- Node 22.23.5 here; CI uses Node 24.
- Not run: staging deploy, signed-in staging check against a disposable desk copy (acceptance 6), physical devices, screen reader.

## Follow-up
- Show a notice when desk threads name change IDs missing from this build's roster (review nit). Today they are ignored silently.
- Independent review of the PR (F11).
- Signed-in staging check that the desk exists in the staging test account (F13), against a disposable copy unless the owner approves reading the real desk.
- Harness owner: per-event desk records and the R15 fix (F4).
- Merge order: PR 225, then PR 226, then this one.

## Dashboard
Pending. The cloud RemoNook connector returns only counts, so the Change log can't be read or verified from here.
