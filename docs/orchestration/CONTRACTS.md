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
  validity: 'valid' | 'malformed' | 'rejected' | 'edited' | 'unauthorized' | 'unsupported';
  // malformed = cannot be parsed; rejected = well-formed but refused by the protocol state machine
  // (competing claim, wrong owner, wrong recipient, unknown reply target, PR does not match thread)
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
  open: number; closed: number;           // GitHub's own counters for the milestone
  itemsFetched: number;                   // milestone issues present in the fact store
  coverage: 'complete' | 'partial';       // 'complete' only when itemsFetched === open + closed
  source: SourceRef }

interface AgentProfile {       // derived; never authoritative
  projectId: string; alias: string;
  role?: string;               // from roster or profile file when the adapter provides one
  lastEventId?: string; lastReportedAt?: string;
  assurance: 'declared';       // the only value until a verified identity source exists
}

interface Warning {
  key: string;                 // stable: kind + evidence sourceIds, sorted
  kind: 'unacknowledged' | 'unanswered-question' | 'blocked' | 'overlap' | 'stale-review'
      | 'stale-checkpoint' | 'head-changed' | 'check-failed' | 'check-unknown' | 'closed-with-open-task'
      | 'milestone-due' | 'edited-event' | 'malformed-event' | 'unauthorized-event'
      | 'protocol-conflict' | 'partial-data';
  severity: 'info' | 'attention' | 'blocker';
  message: string;             // deterministic text; no model output
  evidence: string[];          // sourceIds
  firstSeen: string; lastSeen: string;
}

interface NoteMapping {        // synced; see "Synced settings shape" for bounds and placement
  projectId: string; sourceId: string; noteId: string;
  fieldHashes: Record<string, string>;  // first 16 hex characters of SHA-256 per imported Trait; at most 8 Traits
  importedRevision: string;
}

interface RawEnvelope {        // device-local fact store; the ONLY place full comment text is kept
  sourceId: string;            // gh:issue_comment:<repoId>:<commentId>
  task: number;                // issue or PR number of the thread
  id: number; body: string;    // body at most 6,000 characters (protocol.mjs cap); longer bodies are not stored
  author: { login: string }; author_association: string;
  created_at: string; updated_at: string; html_url: string;
}

interface SyncCheckpoint {     // device-local
  projectId: string; resource: string;  // e.g. 'issues', 'comments:123'
  cursor?: string; etag?: string; since?: string;
  lastAttempt?: string; lastSuccess?: string;
  coverage: 'complete' | 'partial' | 'unavailable' | 'stale';
  retryAfter?: string; error?: string;
}

interface ProjectState {       // reduce() output; never stored, recomputed on every reduce
  project: Project; items: WorkItem[]; milestones: Milestone[];
  agents: AgentProfile[]; tasks: TaskState[];   // TaskState is assess()/desk() output, rebuilt from scratch
  inbox: CoordinationEvent[]; warnings: Warning[];
  freshness: { oldestSuccess?: string; coverage: SyncCheckpoint['coverage'] };
}
```

## Where ownership state is computed (normative)

This resolves the boundary that the independent review on PR 225 found open.

1. **Protocol state is never stored.** `TaskState` (owner, status, handoff, snapshot, warnings) is recomputed inside `reduce(facts, now)` every time, by calling the protocol's own state machine. That is `assess()` for REMONOOK/1, and `desk()` (or its per-event successor, see RN2) for RN2. Staleness (24-hour silence) and head-change warnings therefore stay correct offline and as `now` advances.
2. **The fact store keeps raw envelope comments, and only those.** A comment whose body starts with the protocol prefix (`remonook/`, case-insensitive, as `assess` tests) is stored as a `RawEnvelope` with its full body (at most 6,000 characters), `author_association`, `created_at`, `updated_at` and `html_url`. These are exactly the inputs `assess` needs. Plain comments keep only a 500-character `summary` and a `bodyPointer`.
3. **Open PRs are stored as snapshots** (`number`, `head.sha`, `state`). `reduce` passes `assess` a `Map` of **open PRs only**, as `scripts/agents.mjs` `board()` does. Otherwise "PR closed" is never raised.
4. **Order-independence holds by construction.** `assess` sorts comments by ID. `reduce` sorts envelopes by `id` before calling it and builds fresh state objects on each call. `overlaps()` appends to the states it receives, so it must never be called on states from an earlier reduce.
5. **Bounds:** at most 2,000 raw envelopes and 4 MiB of envelope text per project. When over the limit, the oldest closed threads are dropped first and coverage is reported as `partial`.
6. **RN2 stores nothing.** Its source is the local outline, which is read again on every reduce (see RN2 mapping).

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
- **Idempotent and order-independent:** `reduce(shuffle(facts), now)` deep-equals `reduce(facts, now)`, and calling `reduce` twice in a row gives the same result (no state leaks between calls).
- **Bounded:** at most 5,000 events, 2,000 raw envelopes (4 MiB of text) and 2,000 items per project in the fact store, and at most 500 characters of `summary`.

### REMONOOK/1 mapping

Inside `reduce`, group stored `RawEnvelope`s by thread and call `assess(item, envelopes, openPrsByNumber, nowMs)` from `harness/protocol.mjs`. Every comment `assess` accepts becomes a `CoordinationEvent` with `validity:'valid'`. Each `Comment <id> · <reason>` warning maps to that comment's validity as follows:

| `assess` reason | validity | Warning kind |
| --- | --- | --- |
| `Invalid JSON`, `Expected …`, `Unknown field`, `Wrong task thread`, `Invalid kind or address`, `Missing or invalid summary`, `Supply …`, `Name a different receiving session` | `malformed` | `malformed-event` |
| `Unverified contributor` | `unauthorized` | `unauthorized-event` |
| `Edited event, recheck thread` | `edited` | `edited-event` |
| `Competing claim by …`, `Wrong owner for …`, `Acknowledgement by wrong recipient`, `Unknown reply target`, `Handoff missing, superseded or addressed elsewhere`, `PR does not match thread`, `Claim must match assignment` | `rejected` | `protocol-conflict` (severity `attention`) |

A reason that matches none of these maps to `malformed`, and a test pins the table so that a harness wording change fails loudly. Task-level warnings (head changed, 24-hour silence) become `Warning`s. `overlaps(states)` and `inbox(states, alias)` take the harness states produced in the same reduce, not REST shapes.

`assess` skips every comment that does not start with `remonook/`. Plain comments are therefore collected by the generic adapter, not by this one.

### RN2 mapping

Three constraints, all confirmed by the independent review:

- **Complete snapshots only.** `readTool(doc,'read_page',{id,offset,max_bullets:400})` reports more pages in `structured.next_offset`. Its text says `…more: call read_page again with offset N.`, not `next_offset`. So `desk()`'s own `next_offset` guard (`harness/desk.mjs:42`) does **not** catch a truncated in-app read. The snapshot builder pages until `structured.next_offset === null`, strips the repeated `# …` header and `Path:` line from every page after the first, and concatenates. A test with more than 400 bullets proves no event is lost.
- **Task state, not per-event facts.** `desk()` returns `work` rows with `messages` counts and `"<bulletId> · <reason>"` warnings. It drops the events, and `decode` is not exported. Wrapping `desk()` unchanged yields task state and warnings only. Per-event `rn2:<bulletId>` `CoordinationEvent`s (for the inbox and journal) need a small harness export, for example returning `events` from `desk()` or exporting `decode`, owned by the harness owner (F4). Until then, RN2 shows task state only.
- **Roster source.** When the observed project is RemoNook itself, the bundled `harness/assignments.json` is that project's own roster at build time and may be used, so no network is needed. For any other project the roster must come from that repository at a pinned ref, which is a GitHub fetch (Slice 2 or later).

**Read the outline, not `read_page` (found in Slice 1).** `read_page` escapes Markdown characters in bullet text (`\*`, `\_`, `` \` ``). Inside an RN2 JSON line those are invalid JSON escapes, so `desk()` reports "Invalid event JSON" for any event whose text uses them (risk R15). The in-app path therefore builds the snapshot from raw bullet text with `deskFromOutline` in `src/connected/adapters/rn2.mjs`, which also avoids paging. `readDesk` and `deskSnapshot` stay for the connector path.

RN2 works in-app only while signed in to the account that holds the desk, which is the confirmed test account today (F5).

### Generic GitHub mapping

Issues (excluding `pull_request` duplicates), PRs, reviews, milestones and check runs for each PR head. Plain comments become `kind:'plain'`. No agents are invented. `AgentProfile` stays empty unless another adapter supplies aliases.

## Transport contract (Slice 2, informational)

`RawPage = { resource, items: unknown[], next?: string, etag?: string, rateLimit?: { remaining, resetAt } }`. The transport alone handles pagination, conditional requests, budgets and backoff. Adapters never see headers or tokens. The Slice 1 fixture transport replays `docs/orchestration/fixtures/*.json` with the same shape.

## Synced settings shape (Slice 2+, needs sync-owner review)

```ts
web.connectedProjects = {
  version: 1,
  projects: Record<projectId, Project>,                    // at most 5; tombstones purged after 30 days
  dismissed: Record<projectId, Record<warningKey, string>>, // at most 200 per project; ISO time
}
```

All of `web.connectedProjects` lands in **one** shared root bucket (`leafBucket` hashes `path.slice(0,2)`). So it carries the same risk ADR decision 3 rejects for facts, and must stay small: a target of 64 KiB total, enforced by the validator.

**NoteMappings do not go here.** Twenty projects with 2,000 mappings each would reach megabytes in one bucket. Two options for the sync owner, to decide before Slice 3 writes any mapping:

- **(a)** Store the mapping on the promoted note itself, as a hidden Trait or row field that travels with the bullet's row bucket. This is preferred, because it needs no sync change.
- **(b)** Add a `web.connectedMappings` map keyed by `noteId` to `PER_ROW` in `src/sync-buckets.mjs`. That is a sync protocol change and needs sync-owner review, Worker-first deployment and migration tests.

The validator mirrors `validateDashboard` (safe IDs, size caps, plain objects). Unknown `web` keys currently pass `checkRoot` unvalidated, so adding the key is not itself a hazard. But a validator that **rejects** must reach the Worker and every client before any client writes a value it would reject (same ordering rule as ADR decision 10).
