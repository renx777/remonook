# 2026-12-31-shared-tasks

## Scope
Tasks → Shared tasks for signed-in cloud accounts on feature/shared-tasks-dec31. Based on integration/tabs-top-bar-dec31 at 11b02ea7e4955f2a845ddb288227632c3cf91ec0, the verified staging source including Habits and the top bar. Released on [web staging 405](../../ENVIRONMENTS.md#shared-tasks--31-december-2026) only.

## Cases
- Two people exchange a single-use 15-minute code privately. The issuer verifies the self-chosen name directly and confirms. Both can then assign new tasks.
- Assign Buy groceries with an optional reminder. For me shows incoming work. Sent shows progress and completion. Activity shows the last 30 changes including reschedules. History lists the 100 most recently updated closed tasks.
- The recipient can accept, decline before starting, start, reschedule, finish and reopen. The sender can cancel open work. Either person can disconnect after confirmation, deleting the pair's shared tasks and history for both. Private workspaces stay untouched.

## Decision
Firebase session identity and membership checks on each Worker request. Separate D1 tables avoid copying workspace contents or changing sync formats. Mutations are online with version checks. Times are absolute and shown locally. Visible windows refresh every 10 seconds in the dialog and every 30 seconds when connected outside it. In-app reminders may be late after sleep and can repeat after a reload. No background push, personal calendar insertion or offline writes. Up to 20 links and 50 open tasks per sender per link at creation.

## Verification
TypeScript and 39 focused tests passed across eight files including authorization, expired and repeated code use, stale writes, task transitions, private task regressions and reminders. CHROMIUM_PATH=/usr/bin/chromium node scripts/e2e-shared-tasks.mjs passed using two isolated Chromium contexts, synthetic sessions, the component and handler with SQLite, and simulated time. Phone-width overflow was corrected. Subsequently verified the deployed staging API with two temporary Firebase accounts including rejection of unauthorized completion, then the deployed UI with two new temporary accounts in isolated Chromium sessions at 1200 and 390 pixels. Connected, assigned, accepted, started, advanced the recipient clock, opened the reminder and checked completion and activity on the sender. Removed test links, tasks and identities. Local Chromium used an isolated certificate exception. No physical device check.

## Follow-up
Staging approval received and applied. Verify physical phone delivery and different time zones. Roll back frontend first then Worker, retaining the additive tables. Review data retention and rate limits before wider release.

## Dashboard
Verified RemoNook Development → Change log · b4cb1248-18e4-4042-b168-8862fa7902f9.
