# Sync protocol v3: bucketed workspaces

Status: **implemented, on staging**. Production still runs v2 until it is released.
Rules from `AGENTS.md` still apply: automatic sync, backend acknowledgement and
journal, durable outbox, rich-text CRDTs, no user conflict decisions, no snapshot
replacement.

## Why

In v2 every request opened the whole account in the Worker. A 6.8 MB state needed
about 100 MB of the 128 MB isolate and about 1.7 s of CPU, so an account topped out
at roughly 1,700–10,000 bullets. v3 makes each save cost what it touches.

Measured with 50,000 bullets (44 MB of CRDT state in 267 buckets, Node, the same code):

| Step | v3 |
|---|---|
| App: find the change for one edit | ~2 ms (shared rows are skipped) |
| App: write it to its bucket | ~35 ms, 1 bucket sent |
| Server: commit one edit | 32 ms cold, 9 ms warm |
| Server: pull two revisions | 2 ms, 1 bucket returned |
| AI apps: search / open a page / list 5,000 pages | 46 ms / 2 ms / 164 ms, from projected records (whole document ~0.9 s, used only for writes and complex searches) |

## Model

The v2 CRDT layout is already keyed per record: `rows["[table,id]"]`,
`fields["row",key,field]`, `text:<key>` and root fields by JSON path. Yjs items
under different keys never reference each other. v3 therefore stores an account
as many ordinary Yjs documents ("buckets"), and routes every key to a fixed bucket
with one shared function (`src/sync-buckets.mjs`):

| Bucket | Holds |
|---|---|
| `b0`–`b255` | Row data by FNV-1a of the row key: text, location, fields. Also `web.noteTimes[id]`, which travels with its bullet. |
| `r0`–`r15` | Root fields by their first two path segments, so each settings domain (Workdays, dashboard, …) stays together. `r0` also lists table names. |
| `a` | Attachment manifest. |

A bullet's text, location and fields are always in one bucket, so moves never cross
buckets. Merging is identical to v2. A fuzz test with three offline devices checks
that every delivery order produces the same projection as a single v2 document.

**Read-time repair** (deterministic, never written back):
- a missing parent becomes a root;
- a move cycle is broken at its smallest id;
- invalid mirror links are dropped.

Every device and the server compute the same view, so the server does not need the
whole tree to accept a save.

## Server: one Durable Object per account (`cloud/sync-v3.mjs`)

`SyncSpace` uses SQLite storage:

| Table | Contents |
|---|---|
| `buckets`, `blobs` | Bucket states as binary, in 1 MB chunks. |
| `journal` | One entry per accepted batch: operation id, request hash and per-bucket updates. The last 5,000 are kept. |
| `records` | Projected rows (JSON) and per-row root entries, for the AI apps connection and other server readers. |

**Push** (`POST /sync/v3 {operationId, updates:{bucket:update}, since}`):
1. Opens only the touched buckets (from an LRU cache of about 24 MB).
2. Checks every changed record (bullet shape, dates, metadata), all root domains when
   a root bucket changed, and the attachments manifest (limits and uploaded hashes).
3. Commits the buckets, journal entry, records and revision in one transaction.
4. Replies with the deltas since `since`.

A replayed operation id is acknowledged once. Reusing it with other content gets 409.
A refused batch commits nothing.

**Pull** (`GET /sync/v3?since=`):
- Returns journal deltas merged per bucket, in pages of about 4 MB.
- A device older than the journal gets whole buckets page by page
  (`after`, `target`). Merging a whole bucket is idempotent.

**Live updates:** `GET /sync/v3/ws` (token in the query, because browsers cannot set
WebSocket headers) sends `{revision}` after every commit, using the hibernation API.
While it is connected, the app's 2-second poll becomes a 30-second safety net.

**Server-side changes** (AI apps): `commitServerChange` and `readServerDocument`
dispatch to v3 for v3 accounts. The tool runs on the projected document. Only the
changed keys are sent (`diffPatch`), and they are applied with text rebase onto
whatever devices committed meanwhile.

**Limits:**
- 8 MB per bucket;
- 1 GB per account;
- 4 MB per request;
- 2 MB per attachment and 20 MB of attachments.

A 100,000-bullet account is about 90 MB of state, or about 0.35 MB per row bucket.

## App (`src/sync-outbox-v3.mjs`, `src/data-store.ts`, `src/useCloudSync.ts`)

- **Same outbox semantics as v2:**
  - a stable operation id is persisted before sending;
  - claimed batches are acknowledged by id;
  - edits made during a request stay queued.
- **Bucket storage:** states live in the IndexedDB store `syncBuckets`, as
  `L:<bucket>` (this device's writes) and `R:<bucket>` (everything known). A save
  reads and writes only the buckets it touches, in the same transaction as the notes.
- **Diffing:** the app shares unchanged rows between document versions, so the diff
  skips them by reference and compares in place only the rows that changed.
- **Projection:** cached per bucket version, so only changed buckets are decoded.
- **First sync on a device:** an empty account receives the device's notes; otherwise
  the device adopts the account.
- **Refused batches are repaired automatically.** The app pulls, then runs the server's own
  checks (`src/sync-checks.mjs`) on the received document. An invalid field is reset, a
  failing settings key is removed, and invalid attachments are dropped. The originals are
  kept under "Recovered from this device", and one notice is shown. The correction is
  queued after the original edits and sent with a new operation id. If nothing needs
  repair, the server's reason stays visible and the edits stay pending.
- **After a sync with nothing new**, inspect returns at once. The assembled projection
  is reused, rows are shared instead of cloned, and read-time repair is copy-on-write.

## First use and compatibility

- **First v3 request for an account:** the space copies the account's v2 projection,
  if any, into buckets. It then marks the v2 row (`state_hash='v3'`), so older app
  versions get 426 "Update RemoNook" and cannot write v2 changes.
- **v2 outbox:** pending v2 edits on a device are not carried over.
- **Rollback:** forward-only, as for v2.

## Release order (production)

1. Deploy the sync Worker with the `SYNC_SPACE` Durable Object binding and
   migration (`cloud/config.json`).
2. Release the frontend.

The frontend speaks only v3. Releasing it before step 1 would stop sync.

## Next

- App: when remote changes arrive, the projection is still re-assembled (O(rows)). That
  is fine at tens of thousands of bullets; a per-bucket incremental merge could follow.
- AI apps: plain-word search, page reads and page lists query `records` (an expression
  index on `parentId`). Writes and searches with fields, OR or non-ASCII words still read
  the whole document.
- Spaces and selective cloud sync: add a space id to bucket names.

## Read performance (December 2026 investigation)

**What we saw.** On the shared staging test account (about 7,100 notes), the end-to-end check's full read
(`GET /sync/v3`, paged) takes either about 11 s or 45–75 s, with nothing in between. Across 16 staging runs
since 2 December:
- **Slow periods:** 2 Dec 08:15; 2 Dec 21:20–22:21; 5 Dec 20:07–20:17 UTC. Device sign-in then times out.
- **Fast:** the runs in between, including one right after the 5 Dec server deploys.
- **Ruled out:**
  - **Server changes:** the read path hasn't changed since 30 Nov.
  - **The GitHub runner's region:** the same regions appear in both fast and slow runs.
  - **Overlapping staging runs.**

**How a full read works:**
- The read returns every bucket (up to 273) in pages of up to 4 MiB of raw bytes, about 5.3 MB as base64.
- The client merges the pages and projects them.
- Bucket state never sheds history:
  - deleted rows keep their full content in `_syncDeletedValue`, and their texts stay;
  - overwritten keys and new client ids accumulate.
- Every staging e2e run adds and deletes notes with fresh client ids.

**Measuring.**
- **`scripts/sync-diagnose.mjs`:** read-only. Run it through the manual workflow
  `sync-diagnose.yml`, with a "rounds" input to catch a slow period. It reports, per full read and per page:
  - time to first byte, download time, merge and projection time;
  - bucket sizes and live against deleted rows;
  - the payload deleted rows keep;
  - text and client-id counts.
- **The server:** `GET /sync/v3` now carries `Server-Timing` (`queue` = wait behind serial work in the
  account's object, `object` = the Worker's round trip to it) and `X-Sync-Pull` (buckets, bytes, more).
  Pulls over 2 s, and 2% of all pulls, are logged as `sync_pull`.
- **The Worker** now passes the object's JSON page straight through instead of parsing and serialising it
  again.
- **`scripts/e2e-sync.mjs`** prints each server read's time, pages and fetch/projection split.

**First measurements (5 Dec, about 7,100 notes, 23 MB in 5 pages):**

| Time (UTC) | Full read | Per page | Notes |
|---|---|---|---|
| 20:56 | 77–80 s | first byte 15–19 s | old server |
| 21:05 | 10–12 s | first byte 0.3–0.6 s | new server; the object answers in about 0.3–0.4 s with no queue wait |
| 21:2x | about 60 s | about 12 s | e2e run; the object still answers in about 0.3 s |

- **So the object is fast.** The slow part lies between it and the client.
- **Second step.** Pages now also report `transfer` (the time for the object's whole page to reach the
  Worker), the Cloudflare locations of the object and of the Worker serving the client, and the bytes on
  that hop. `compress=1` gzips the hop, so the diagnosis compares plain and compressed reads.

**Cause (measured 5 Dec, 21:32–22:00 UTC, three rounds of four reads):**
- **Where things run:** the test account's object runs in **Singapore** (`object_colo=SIN`), where the
  account was first used. GitHub's US runners are served by the **Los Angeles** Worker (`edge_colo=LAX`).
- **The object is fast:** it builds each page in about 0.35 s, with no queue wait.
- **The slow part is the trans-Pacific hop:** carrying each ~5.4 MB page from the object to the Worker
  takes about 9–11 s in slow periods (about 0.5 MB/s) and about 1 s in fast periods. That explains the two
  modes.
- **Gzipping the hop fixes it:** pages shrink to about 1.06 MB, the hop takes about 2 s even in slow
  periods, and full reads drop from 47–51 s to 13–16 s.

| Hop | Wire bytes per page | Hop per page (slow period) | Full read (slow period) |
|---|---|---|---|
| plain | ~5.4 MB | 9–11 s | 47–51 s |
| gzip | ~1.06 MB | ~2 s | 13–16 s |

**Fix:**
- **Gzip by default:** pages now cross the object-to-Worker hop gzipped. `compress=0` disables this, for
  measurement only.
- **Device hop (6 Dec):** a device that sends `Accept-Encoding: gzip` (browsers, the apps' webviews and
  Node fetch) now receives the object's gzipped page as is, with `Content-Encoding: gzip`. Others still get
  plain JSON. `X-Sync-Pull` reports `device_encoding`.
- **Not affected:** devices near the object (the owner's) were never slow.

**Smaller, separate finding: retained history.**
- The account stores 17.5 MB for about 7,100 notes. 2,849 deleted rows keep 2.0 MB of their old content,
  and 2,614 deleted texts remain.
- One bucket has 569 client ids, because every test browser is a new client.
- This adds roughly 20–30% to reads. Compacting it is a separate change and needs the owner's approval
  and a full backup first.

**After sending gzip to devices (6 Dec):**
- Devices download about 1.06 MB per page in about 40 ms.
- Full reads from the US test machines stay about 16–21 s. Almost all of it is the object-to-Worker hop
  from Singapore: about 3.2 s per gzipped page in a slow period, 13 s per plain page.
- Further gains would need fewer bytes (compacting retained history) or a nearer object for those
  devices.
