# RemoNook project memory

[Start the next session](HANDOVER.md) · [Roadmap](ROADMAP.md) · [Backlog](BACKLOG.md) · [Issues](KNOWN-ISSUES.md) · [Decisions](DECISIONS.md) · [Deployments](DEPLOYMENTS.md) · [Change records](changes/)

GitHub holds the technical record. The confirmed test account has a top-level **RemoNook Development** outline for planning and a short, readable history. Use the same change ID in both. Technical documents under [docs](../) remain authoritative for their subject. The dashboard is a summary and can lag. Check source and deployment markers before making release claims.

## Every change

1. Read [agent rules](../../AGENTS.md), the handover, the feature record and linked specifications. Check current branches, overlapping PRs and actual environment markers. Name the workstream alongside the phase.
2. Copy [the template](TEMPLATE.md) into changes/YYYY-MM-DD-topic.md. Use the filename without extension as a unique ID. Cover each architecture or data change, user case, new feature, enhancement, regression, fix, configuration change and consequential decision. Group related changes in one record with a separate case and outcome per change. Record the intent and tradeoffs of important conversations, including decisions to defer work. Omit raw transcripts, personal data, account identifiers and secrets.
3. Update [handover](HANDOVER.md) and the relevant feature record. Update decisions, roadmap, issues, backlog or release ledger when affected. For fixes record the cause, reproduction, expected result and regression check. For architecture record compatibility, migration, sync and rollback implications. Separate measured results from assumptions and tests still needed.
4. In the confirmed test outline, find **RemoNook Development → Change log**. Read before editing. Search the exact change ID, append only if absent, otherwise update the matching entry with its current version. Use an idempotency key for each distinct write. Include ID, outcome, verification, PR or branch and next step. Update the tracker Traits, tasks and affected sections. Read back the result. Never replace a whole outline. If access is ambiguous or unavailable, record **Pending** and the retry action in the change and handover. Reconcile pending entries at the next authorized session.
5. Run `node scripts/check-project-log.mjs origin/main` on the feature branch. Commit the record with the work, link it in the PR and record actual releases in [the environment ledger](../ENVIRONMENTS.md). Add evidence to the same record for follow-ups. A documentation-only verification update can use the existing record. Never promote a staged feature by implication.

The PR check validates record structure and handover updates. It cannot inspect a private account or judge whether a summary is accurate. No app credentials belong in CI. The bootstrap audit is selective. Missing evidence is an open question.

## Feature index

[Pages](features/pages.md) · [Dashboard](features/dashboard.md) · [Commands, Settings and Help](features/commands.md) · [Supertags](features/supertags.md) · [Calendar](features/calendar.md) · [YouTube](features/youtube.md) · [Pinboard](features/pinboard.md) · [Collections](features/collections.md)

[Connected Projects proposal](../GITHUB-ORCHESTRATION.md) · [Competitor research](research/competitor-analysis.md) · [Performance](research/performance.md) · [Ideas](research/future-features.md) · [Sync](../SYNC-V3.md) · [MCP](../MCP.md) · [AI](../AI-ASSIST.md) · [Native builds](DEPLOYMENTS.md)

## What the check covers

The Project memory workflow compares the PR merge against its base. Changes outside docs/project and docs/ENVIRONMENTS.md require a dated record and a handover update. The workflow also checks edited records and protects existing log filenames. On a local branch the script includes staged, unstaged and untracked files. A successful check confirms structure only. Repository administrators control whether a failed check blocks merging.

## Cross-agent coordination

[Session startup](../../harness/START.md) and [message protocol](../../harness/PROTOCOL.md) describe the test Agent desk and optional public thread. Link the canonical thread and outstanding handoff in a change record when work moves between sessions. Keep enduring decisions in Git even after a thread closes.
