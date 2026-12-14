# Decision history

## 2026-12-12 · Durable project memory

The owner requested ongoing logging of architecture, cases, feature changes, fixes and important discussions across sessions. Keep the technical record versioned with the source. Use a test-account outline for short summaries, decisions and tasks. This keeps project recovery possible during an app outage. The tradeoff is a second update, tracked explicitly in each change. [Procedure](PROJECT.md).

## Recovered product context

- Keep user-authored Traits editable underneath [supertags](features/supertags.md) and [collection views](features/collections.md). A shelf should supply its child entries without repeated tagging.
- Separate page zoom, workspace font default and per-page preference. Scope session text undo to the active page to avoid changing another document. [Pages](features/pages.md).
- Preserve automatic account convergence, both sides of concurrent edits, and the durable outbox. Avoid manual device-copy selection. [Sync contract](../SYNC-V3.md).
- Preserve staging first and explicit release-specific production approval. [Release controls](../../AGENTS.md).

These are summaries of existing product direction. For a reversal, append the new decision, the reason and the superseded item.

## 2026-12-12 · Cross-agent continuity

Use the confirmed test account for working messages and explicitly authorized public issue or PR threads for shareable events. Reuse GitHub commit and review evidence, with a separate takeover acceptance tied to the offered head. Avoid a central mutable lock file, grant no automatic authority to messages, and preserve project records when a session ends. [Harness](../../harness/README.md).

## 2026-12-12 · Assignment and ownership

Keep a versioned scope roster and a private, append-only event thread per change. Planned assignment, acknowledgement, claim and takeover are distinct. Use one transition implementation for both transports. Live checks read GitHub separately to avoid publishing private coordination. A rehearsal proves the workflow, never actual acceptance.

## 2026-12-14 · Connected Projects first source

RN2, the private Agent desk, is the first live source for Connected Projects. It is read in-app from the account that holds the desk, with no network. REMONOOK/1 stays implemented for fixtures and other repositories. The owner accepted that Slice 1 reuses no PKM surfaces. Notes, Traits, Collections, Calendar and Canvas come in a later slice. [Decisions F2 and F12](../orchestration/README.md#founder-decisions) · [Slice 2 proposal](../orchestration/SLICE-2-SCOPE.md).
