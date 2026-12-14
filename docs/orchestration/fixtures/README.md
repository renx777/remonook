# Synthetic fixtures

Synthetic data only. `example-org/example-repo`, every alias (`writer/demo`, `reviewer/demo`, …) and every SHA (`1111…`, `2222…`) are invented. Never add private pilot data, real repository names, account identifiers or desk content here: this repository is public.

| File | Shape | Purpose |
| --- | --- | --- |
| `example-repo.json` | GitHub REST shapes: repository, issues (including one PR duplicate), pulls, reviews, check runs by head SHA, milestones, and issue comments by issue number | Generic GitHub and REMONOOK/1 adapters |
| `rn2-desk.json` | `{plan, markdown}`: a roster plus a Session messages snapshot in `read_page` Markdown form | RN2 adapter through `harness/desk.mjs` `desk()` |

## Expected results (oracle for Slice 1)

These were checked on 2026-12-14 against `main` `d7d86c9` by calling the unmodified harness functions.

**REMONOOK/1.** Call `assess(issues[0], comments["12"], pullsByNumber, Date.parse("2026-01-05T18:00:00Z"))`:

- Status `awaiting takeover`, owner `writer/demo`. Valid events: CLAIM, CHECKPOINT, HANDOFF, QUESTION.
- Comment 9005 is a TAKEOVER from a `NONE` association, so it is rejected as `Unverified contributor`.
- Comment 9006 is an edited RELEASE, flagged `Edited event, recheck thread`. Ownership does not change.
- Comment 9007 is a malformed envelope, flagged `Invalid JSON`.
- Comment 9008 is hostile plain text. It is not an envelope, so it stays human context and must render inert.
- The task-level warning `Work head changed or PR closed` appears because the handoff names head `1111…` while PR 13 is now at `2222…`.
- `inbox(…, "reviewer/demo")` returns HANDOFF, CHECKPOINT and CLAIM. Team broadcasts count.

**Generic GitHub and reducer (milestones and checks arrive in Slice 1.5).** PR 13's only review approved `1111…`, so the reducer must raise `stale-review`. `build-and-test` failed, giving `check-failed`, and `project-log` is still running, giving `check-unknown`. Milestone M1 reads "2 of 3 closed" from GitHub's counters. Only 2 of its 3 issues are in the fixture (12 and 14), so `itemsFetched` is 2 and `coverage` is `partial`. Issue 13 is a PR duplicate and must not count as an issue.

**RN2.** Call `desk(markdown, {plan, now: Date.parse("2026-01-05T13:00:00Z")})`:

- Status `awaiting takeover`, owner `writer/demo`, 4 valid events (ASSIGN, ACK, CLAIM, HANDOFF).
- e5 is a TAKEOVER by a recipient the handoff didn't name, rejected as `Handoff missing, superseded or addressed elsewhere`.
- `PR head unverified` appears because the call runs without `live`.
- The unregistered legacy bullet is ignored.

**Note.** `applyEvent` accepts ASSIGN only from the literal `asta/integration`. A project with a different coordinator needs the parameterization proposed in F4.

`guardPublication` passes on both files.
