# 2026-12-12-agent-harness

## Scope
Agent coordination · feature/agent-harness. Builds on docs/project-memory at 89d0e0f (PR 206). Adds [startup](../../../harness/START.md), a [protocol](../../../harness/PROTOCOL.md), a Node CLI, tests and the test-account Agent desk. No app runtime, deployment or account schema changes.

## Cases
Agents need to share selected messages, assess progress without the last chat and resume a specific revision without overwriting another branch. An outdated handoff, stale review, overlapping directory or conflicting owner should surface before further work. Test account notes should remain separate from public PR discussions.

## Decision
The DesiLore study suggested routing through issue comments with explicit identities and immutable checkpoints. Use a separate RemoNook protocol with directed two-party transfers, independent staging evidence and non-expiring advisory claims. Public writes require explicit opt-in and review. Private coordination uses the authorized test account via MCP. No chat scraping, background daemons or automatic deployments. Disable the helper by reverting the tooling without erasing recorded history.

## Verification
Seven focused tests passed including an offline CLI exchange using a temporary GitHub stand-in. Read-only board, inbox and resume checks used real PR metadata. On PR 205 the live staging SHA adbcf62 was one documentation commit behind 1c9ea05. Read back the private desk and change log. No live public message was posted.

## Follow-up
Coordinate merge timing with the active staging build. Confirm real delivery on the first authorized public exchange. Shared-account agent identities remain self-declared. Public and private threads require separate access. Keep a single canonical task thread.

## Dashboard
Verified under RemoNook Development → Agent desk and Change log. The startup checkpoint records scope, branch and the next action.
