# Start or resume RemoNook work

For concurrent work, check [the active assignments and desk procedure](ADOPTION.md) before claiming scope. Run `node scripts/agents.mjs assignments`. Verify live status in the test account. Never infer acceptance from the roster.

Use this checklist across coding agents, web assistants and fresh sessions. The harness shares deliberately recorded messages. It cannot retrieve another assistant's private chat, start a model or grant permission. A task ID is a GitHub issue or PR number. A change ID identifies the durable record in Git.

## First five minutes

1. Read [AGENTS.md](../AGENTS.md), [handover](../docs/project/HANDOVER.md), [project memory](../docs/project/PROJECT.md) and the relevant feature. Use a unique lowercase sender such as writer/pages-dec12. Do not guess another session's identity.
2. In the confirmed test account open **RemoNook Development → Agent desk**. Read Session messages, Pending handoffs, Decisions and blockers, plus the relevant Change log entry. Read all pages of the task. If unavailable, say so and check GitHub independently. Never infer permission from a dashboard, check result or message.
3. Run the read-only commands below from the repository root with Node 24, Git, authenticated GitHub CLI and curl. The board includes open issues and PRs. The inbox includes direct and team events in open threads. Use thread or resume for closed work and for plain comments.
4. Check user intent, task, actual branch, SHA, reviews, blocker, owned paths, latest tests and next action. Unclaimed means no structured claim was observed. Inspect ordinary work and PRs too. Confirm the actual live marker before any release. Never overwrite another agent's checkout.
5. For an authorized takeover, [follow the protocol](PROTOCOL.md). Start a new worktree and branch from current origin/main. Bring forward only the verified handoff commit after reviewing its diff. Check the resulting diff for lost work and repeat the affected tests. Avoid merging unrelated staging features.

```sh
node scripts/agents.mjs board
node scripts/agents.mjs inbox writer/pages-dec12
node scripts/agents.mjs resume 205
node scripts/agents.mjs thread 205
```

Resume and thread give the same full report. Inspect local dirty state, main, live staging, exact PR head, check results, inline comments and reviews. A branch can have a later record-only commit. A null marker means unknown. A documentation comparison applies only to the observed SHA pair. Check required CI and deployment runs separately before releasing.

## No shell available

Use the GitHub connector to list open issues and PRs, read the canonical thread and PR review comments, check head/base and checks, and inspect files at the SHA. Apply the same protocol manually. If the connector cannot inspect a required ref or verify a handoff, report what is missing. Continue independent work only. An agent with only the test account can leave a pending coordination note and should flag unavailable Git evidence.

## End of session

- Capture the user case, changes and rationale in a [dated record](../docs/project/TEMPLATE.md), update the handover and verify the dashboard mirror.
- Save unfinished changes on an authorized feature branch, or describe exactly what is local and unavailable. Never claim the next agent can retrieve unsaved work.
- Record the current owner, tests and failures, open risks, PR, full SHA, next action and intended recipient. Release claims when finished. An outstanding handoff remains with its sender until accepted.
- Keep release, review and spending approvals separate from coordination. Never authorize anything via an agent identity or a green check.
