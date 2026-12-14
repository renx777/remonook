# Parallel work · Phase 2

Use [assignments.json](assignments.json) for planned responsibilities and the confirmed test account for current ownership. A registered assignment is an invitation. Each session acknowledges and claims its own work. The coordination names below are roles, not proof of a model's identity.

| Session | Branch to create from updated main | First checkpoint |
| --- | --- | --- |
| opus/pages | feature/pages-advanced | Scope advanced tables, callouts, images, block movement, indentation and alignment. Include Markdown round-trip, undo, sync, touch and flashcard cases. |
| sol/performance | feature/performance-baseline | Specify datasets, cold and warm runs, device class and repeatable budgets for startup, typing, scrolling, dialogs, navigation, collections, Calendar, Dashboard and Pages. |
| asta/integration | feature/harness-adoption for Phase 2 | Review claims and shared surfaces. Use a fresh branch for subsequent integration. Wait for both actual worker acknowledgements and claims before starting Phase 3. |

## Trigger sequence

1. Integration checks main, current staging, open work and the Agent desk. Once Phase 2 is available on main, start Pages and Performance independently, in parallel. The agent harness does not launch another tool.
2. Each worker reads [START](START.md), finds their change ID in the roster and reads the matching thread in **RemoNook Development → Agent desk → Session messages**. Check Pending handoffs and Decisions and blockers too. Check ordinary PRs and GitHub messages. Confirm the user has actually assigned this session.
3. Use a separate checkout per session. From a clean repository, run `git fetch origin refs/heads/main:refs/remotes/origin/main` then `git worktree add -b <assigned-branch> <new-directory> origin/main` with actual names substituted. Check for existing work first. Never reuse a dirty checkout. Capture `git rev-parse origin/main` for the claim.
4. Append ACK in response to the ASSIGN bullet, then CLAIM under the same dated parent. Include the base SHA, branch in text and next action. Re-read all current threads, confirm ownership and resolve warnings before editing. Append CHECKPOINT with the planned tests. Record changes under the assigned ID in project memory.
5. On a tested PR, send a directed HANDOFF to asta/integration with current head, tests, risk and next action. Link it from Pending handoffs. The recipient checks the PR and head independently and replies TAKEOVER only if authorized. To request review without transferring ownership, use QUESTION and REVIEW. RELEASE ends ownership. Close the pending link with a reply.

## Scope boundaries

- The paths in the roster are starting scopes. Coordinate any extension with integration before editing. Performance may benchmark Pages from outside the editor. Pages keeps document edits and compatibility tests.
- Reserve shared entry points, dependencies, schema, sync, workflows and deployments for explicit coordination. Neither worker publishes staging. A release or merge still follows AGENTS.md.
- Each worker owns its dated change file and adds a small handover section keyed by ID. Preserve both sections on integration. Include other shared documentation in the checkpoint. Stage one combined build after review.
- This wave's phase gate is manual. Check real acknowledgements, owners and recent progress. Do not count synthetic tests or prior sessions.

## Read the board

```sh
node scripts/agents.mjs assignments
node scripts/agents.mjs inbox opus/pages
node scripts/agents.mjs desk opus/pages < "$SESSION_SNAPSHOT"
node scripts/agents.mjs desk asta/integration --live < "$SESSION_SNAPSHOT"
```

The first command validates planned path overlaps offline. Inbox and board use GitHub and include planned assignments. Desk consumes raw MCP read_page Markdown from the Agent desk or Session messages, including bullet IDs and versions. Fetch all pages in order. If paginated, join the bullet lines under one original heading and remove pagination metadata only after confirming completeness. Use a private temporary file outside Git or stdin, then discard it. Without a shell, inspect the same events manually. No account token is needed by the CLI.

Desk uses registered threads only. It replays direct RN2 bullets in outline order. Thread names start with the exact change ID followed by a space, middle dot and label. Keep events append-only, do not reorder them. Legacy notes and rehearsal threads remain manual context. Exit 2 indicates warnings, 1 means an input or access error. Live mode also reads open GitHub work and checks base drift, overlapping claims and stale or closed PRs. No private content is posted. A local snapshot cannot establish freshness, identity or authority.

## Send through the private connector

Use `node scripts/agents.mjs desk-draft CHANGE-ID < event.json` to validate one event and print a timestamped list item. Use a private input file. Example input for the assigned Pages session after it has read the thread, replacing the placeholder with the actual ASSIGN bullet ID.

```json
{"kind":"ACK","from":"opus/pages","to":"asta/integration","reply":"ASSIGN-BULLET-ID","text":"Read the scope and checked for overlap."}
```

Append the single output item with write_notes to the dated thread, exactly as printed. The draft escapes Markdown characters such as `*`, `_` and backticks so the stored bullet is the literal event, and desk undoes the connector's escapes before parsing. Use a unique idempotency key and reuse it for retries. Read it back before proceeding. Each bullet is a single line starting with RN2 and a JSON object containing UTC at, from, to, kind and text. Use the fields from [PROTOCOL](PROTOCOL.md) with the following differences.

- ASSIGN is private only and must match the roster and coordinator. The dated parent supplies the task ID. Replies use actual prior bullet IDs.
- CLAIM defaults to the roster paths. Optional paths are repository-relative. Path conflicts and expanded scope need review. Claims are advisory.
- Use exactly the PR and full SHA from the offer for TAKEOVER. An acknowledgement alone never transfers work. A later checkpoint supersedes an offer. Verify the current SHA separately before acceptance.

The desk is canonical for this wave. Do not duplicate claims publicly. The rehearsal used two simulated roles in a separate test thread. It generated no genuine worker acceptance.

## Integration readiness

Run `node scripts/agents.mjs readiness 213 214 < "$SESSION_SNAPSHOT"` with the PR numbers for the current roster. Supply a fresh complete private snapshot as described above. The command reads GitHub and the staging marker. It reports claims, missing or stale responses, current checkpoints, handoffs, PR conflicts, changed and renamed paths shared by open PRs, and build and project log results. Include all relevant PRs. A PR outside the roster needs separate review.

A merged branch is reported as delivered only when its merge commit is confirmed on main. Its original acknowledgement remains visible separately. The dashboard array is a summary for review before appending to the private desk. Exit 2 means attention required, exit 1 means verification failed. A clear report still requires independent review and release authorization. Recheck immediately before merging. Live automation awaits both workers' own acknowledgements and claims.

### Resume after interruption

Read the full registered desk threads and pending transfers again. Re-fetch main and PR heads, including closed assignment PRs and any integration replacements. Supply all of them to readiness. Compare the live staging SHA and exact CI runs separately. Record the active checkout, local changes, verified base and next action before resuming.

The report lists missingAdoption even if the assignment was merged or released. Only a valid acknowledgement of the assignment and a valid claim from that worker count. Even an empty list requires verifying genuine participation. Never reconstruct events for another worker. A missing worker, stale offer, unexpected owner or conflicting change needs human review on the desk. Record the evidence and responsible owner under Decisions and blockers. Resolve superseded handoffs with replies, never by erasing history. No launch, merge, deployment or dashboard write is authorized by this report.
