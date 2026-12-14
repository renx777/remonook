# Data models, adapter contracts and protocol review

Proposed contracts for review. Field names are normative for Slice 1 tests. Types use TypeScript notation, but modules stay plain ESM (`.mjs`) with JSDoc, as `harness/` and most `src/*.mjs` do.

## Protocol review

| | HARNESS/1 | REMONOOK/1 | RN2 |
| --- | --- | --- | --- |
| Canonical transport | GitHub issue comments in the adopting repository | GitHub issue or PR comments in this repository | Bullets under **RemoNook Development → Agent desk → Session messages** in the confirmed test account |
| Canonical source of the rules | External (DesiLore, `harness/README.md` cites commit `761625c`). **Not available to this audit** | `harness/PROTOCOL.md`, `harness/protocol.mjs` | `harness/ADOPTION.md`, `harness/desk.mjs`, `harness/assignments.json` |
| Envelope | Per spec §4: first-line envelope with recipients and default or team routing. Exact grammar unverified | `REMONOOK/1 {json}` on line 1, then a Markdown body. 6,000-character cap | `- RN2 {json}` single-line bullet. UTC `at`, 1,200-character `text`, no line breaks |
| Ordering | Comment ID (spec) | GitHub comment ID ascending | Outline order of direct children of a registered dated thread |
| Kinds | Per spec: includes ASSIGN, DECISION, ACK, HANDOFF, REVIEW. Full list unverified | CLAIM, CHECKPOINT, QUESTION, ACK, BLOCKED, HANDOFF, TAKEOVER, REVIEW, RELEASE | REMONOOK/1 kinds plus ASSIGN (only from `asta/integration`, matching the roster) |
| Ownership transfer | Unverified | Only TAKEOVER, replying to the current HANDOFF with the same `pr` and `head`. ACK never transfers | Same as REMONOOK/1. Claim defaults to roster paths |
| Edits | Spec: flag edited or malformed messages and evaluate them again | Edited comment → warning, event ignored (`updated_at!==created_at`) | Append-only by convention; corrections are new events. The `v=` version is visible in snapshots |
| Author trust | Declared owner for ASSIGN and DECISION, unverified | `author_association` must be OWNER, MEMBER or COLLABORATOR. `from` is self-declared | Account access only. `from` is self-declared |
| Release semantics | Protocol-specific; preserve | RELEASE gives up ownership only. Never a deployment | Same |

**Conclusions.**

1. REMONOOK/1 and RN2 share one state machine (`applyEvent`), so one reducer serves both.
2. HARNESS/1 must not be inferred from REMONOOK/1. Its adapter ships as `unsupported` until F3 is resolved.
3. Every alias is a declared label, never an identity. The UI must say "declared as".
4. RN2 and REMONOOK/1 can both describe the same task. They are never merged into one ledger. Each project chooses one canonical coordination source, and the other shows as context with a "secondary source" label (spec §4).

## Normalized records

```ts
type Provider = 'github' | 'remonook-desk' | 'fixture';
type AccessClass = 'public' | 'private' | 'synthetic';

interface SourceRef {          // where a fact came from; never a credential
  provider: Provider;
  container: string;           // GitHub numeric repo ID, desk root bullet ID, or fixture ID
  kind: 'issue' | 'pull' | 'issue_comment' | 'review' | 'review_comment' | 'check_run' | 'milestone' | 'desk_event' | 'file';
  id: string;                  // provider ID as a string (comment ID, bullet ID, ...)
  url?: string;                // https://github.com/... only; anything else is dropped (see SECURITY)
  revision: string;            // GitHub updated_at, desk bullet version, or fixture revision
  observedAt: string;          // ISO UTC, when this device fetched it
  access: AccessClass;
}

interface Project {
  projectId: string;           // local UUID
  accountScope: string;        // storageAccountKey(); never sent to GitHub
  provider: 'github' | 'fixture';
  repoId: string;              // immutable numeric ID; display name stored separately
  displayName: string;         // owner/name at last fetch
  defaultBranch: string;
  adapter: { id: AdapterId; version: string; chosen: 'detected' | 'manual'; evidence: DetectEvidence[] };
  canonicalCoordination: 'github' | 'desk' | 'none';
  deskRootId?: string;         // RN2 only, same account
  backfillDays: number;        // default 30, max 90
  createdAt: string;
  removed?: boolean;           // tombstone
}

type NormalizedKind =
  | 'assign' | 'claim' | 'checkpoint' | 'question' | 'ack' | 'blocked'
  | 'handoff' | 'takeover' | 'review' | 'release' | 'decision' | 'plain';

interface CoordinationEvent {
  sourceId: string;            // e.g. gh:issue_comment:<repoId>:<commentId> | rn2:<bulletId> | fx:<id>
  revision: string;
  protocol: 'HARNESS/1' | 'REMONOOK/1' | 'RN2' | 'none';
  kind: NormalizedKind;
  rawKind?: string;            // protocol's own kind, kept for display
  task: string;                // issue/PR number as a string, or desk change ID
  from?: string;               // declared alias
  to?: string[];               // declared recipients; ['team'] for broadcast
  replyTo?: string;            // sourceId of the target
  pr?: number; head?: string;  // 40-character SHA when present
  base?: string; paths?: string[];
  fields: Partial<Record<'tests' | 'risk' | 'next', string>>;
  summary: string;             // plain text, at most 500 characters, control characters stripped
  bodyPointer?: SourceRef;     // full body stays at the source
  author?: { login: string; association: string };  // GitHub only, as reported
  at: string;                  // created_at or event `at`
  validity: 'valid' | 'malformed' | 'edited' | 'unauthorized' | 'unsupported';
  diagnostics: string[];
  source: SourceRef;
}

interface WorkItem {           // issue or PR
  sourceId: string; repoId: string; number: number;
  type: 'issue' | 'pull';
  title: string; state: 'open' | 'closed' | 'merged';
  milestoneId?: string; labels: string[]; assignees: string[];
  createdAt: string; updatedAt: string; closedAt?: string;
  pull?: { head: string; base: string; draft: boolean; mergeable: boolean | null; mergedSha?: string };
  checks?: { name: string; result: 'success' | 'failure' | 'pending' | 'neutral' | 'skipped' | 'unknown'; headSha: string }[];
  reviews?: { reviewer: string; state: string; commitId: string; at: string; sourceId: string }[];
  source: SourceRef;
}

interface Milestone { sourceId: string; repoId: string; number: number; title: string; dueOn?: string;
  open: number; closed: number; coverage: 'complete' | 'partial'; source: SourceRef }

interface AgentProfile {       // derived; never authoritative
  projectId: string; alias: string;
  role?: string;               // from roster or profile file when the adapter provides one
  lastEventId?: string; lastReportedAt?: string;
  assurance: 'declared';       // the only value until a verified identity source exists
}

interface Warning {
  key: string;                 // stable: kind + evidence sourceIds, sorted
  kind: 'unacknowledged' | 'unanswered-question' | 'blocked' | 'overlap' | 'stale-review'
      | 'stale-checkpoint' | 'check-failed' | 'check-unknown' | 'closed-with-open-task'
      | 'milestone-due' | 'edited-event' | 'malformed-event' | 'unauthorized-event' | 'partial-data';
  severity: 'info' | 'attention' | 'blocker';
  message: string;             // deterministic text; no model output
  evidence: string[];          // sourceIds
  firstSeen: string; lastSeen: string;
}

interface NoteMapping {        // synced, small
  projectId: string; sourceId: string; noteId: string;
  fieldHashes: Record<string, string>;  // SHA-256 of last imported value per Trait name
  importedRevision: string;
}

interface SyncCheckpoint {     // device-local
  projectId: string; resource: string;  // e.g. 'issues', 'comments:123'
  cursor?: string; etag?: string; since?: string;
  lastAttempt?: string; lastSuccess?: string;
  coverage: 'complete' | 'partial' | 'unavailable' | 'stale';
  retryAfter?: string; error?: string;
}

interface ProjectState {       // reduce() output; never stored
  project: Project; items: WorkItem[]; milestones: Milestone[];
  agents: AgentProfile[]; tasks: TaskState[];   // TaskState mirrors harness assess() output
  inbox: CoordinationEvent[]; warnings: Warning[];
  freshness: { oldestSuccess?: string; coverage: SyncCheckpoint['coverage'] };
}
```

## Adapter contract

```ts
interface Adapter {
  id: 'generic-github' | 'remonook-1' | 'rn2' | 'harness-1';
  version: string;                         // bump on any normalization change; stored on Project
  ownershipModel: 'none' | 'claim-handoff-takeover' | 'declared-owner';
  detect(input: {
    files: Record<string, string | null>;  // only paths from DETECT_PATHS, at a pinned ref, each at most 64 KiB
    sampleComments: { body: string }[];    // at most 50 recent comment bodies
  }): { confidence: 0 | 0.25 | 0.5 | 0.75 | 1; evidence: DetectEvidence[]; version?: string };
  normalize(page: RawPage, ctx: { project: Project; now: string }):
    { events: CoordinationEvent[]; items: WorkItem[]; milestones: Milestone[]; diagnostics: string[] };
  reduceExtras?(events: CoordinationEvent[], items: WorkItem[], ctx): Partial<ProjectState>;
}

const DETECT_PATHS = ['AGENTS.md', 'harness/README.md', 'harness/PROTOCOL.md', 'harness/assignments.json'];
```

**Rules every adapter must meet:**

- **Pure:** no network, storage, DOM, clock (`now` is passed in) or randomness, and no `eval`, `Function` or dynamic `import`.
- **Detection is evidence, not proof:** a file alone tops out at 0.5. Only valid sample envelopes raise it further. The user can always choose an adapter manually, and generic GitHub is always offered.
- **Normalization is total:** anything unparseable becomes `validity:'malformed'` with diagnostics and is kept as `plain` human context. Nothing throws out of `normalize`.
- **Idempotent and order-independent:** `reduce(shuffle(facts))` deep-equals `reduce(facts)` after sorting by the protocol's order key.
- **Bounded:** at most 5,000 events and 2,000 items per project in the fact store, and at most 500 characters of `summary`.

### REMONOOK/1 mapping

Group comments by issue or PR, then call `assess(item, comments, prsByNumber, nowMs)` from `harness/protocol.mjs`. Each comment that passes yields a `CoordinationEvent` with `validity:'valid'`. Each `warnings[]` entry of the form `Comment <id> · <reason>` maps to the matching event's `validity` (`Edited event…` becomes `edited`, `Unverified contributor` becomes `unauthorized`, anything else becomes `malformed`). Task-level warnings become `Warning`s. `overlaps(states)` drives `overlap` warnings, and `inbox(states, alias)` drives the inbox for a chosen alias.

### RN2 mapping

`readTool(doc,'read_page',{id:deskRootId})` in the desk's own account returns Markdown, and `desk(markdown,{plan,now})` returns a report. The plan comes from the project's roster at the pinned ref, never the bundled `assignments.json`. Event `sourceId` is `rn2:<bulletId>`. Pagination must be complete: `desk()` rejects `next_offset`, so the snapshot builder concatenates pages first.

### Generic GitHub mapping

Issues (excluding `pull_request` duplicates), PRs, reviews, milestones and check runs for each PR head. Plain comments become `kind:'plain'`. No agents are invented. `AgentProfile` stays empty unless another adapter supplies aliases.

## Transport contract (Slice 2, informational)

`RawPage = { resource, items: unknown[], next?: string, etag?: string, rateLimit?: { remaining, resetAt } }`. The transport alone handles pagination, conditional requests, budgets and backoff. Adapters never see headers or tokens. The Slice 1 fixture transport replays `docs/orchestration/fixtures/*.json` with the same shape.

## Synced settings shape (Slice 2+, needs sync-owner review)

```ts
web.connectedProjects = {
  version: 1,
  projects: Record<projectId, Project>,                    // tombstoned with removed: true
  mappings: Record<projectId, Record<sourceIdHash, NoteMapping>>,
  dismissed: Record<projectId, Record<warningKey, string>>, // ISO time; local dismiss never mutates GitHub
}
```

The validator mirrors `validateDashboard` (safe IDs, size caps, plain objects). It must be added to `src/sync-checks.mjs` `ROOT_CHECKS` and deployed to the Worker before any client writes the key (ADR, decision 10).
