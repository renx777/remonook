# 2026-12-13-pages-move-relocation

## Scope
Fixes the Pages concurrent-edit production blocker from [2026-12-13-integration-readiness](2026-12-13-integration-readiness.md) and [2026-12-13-pages-concurrent-move](2026-12-13-pages-concurrent-move.md). Branch `claude/project-thread-8fxju1` from main `53d1e47`, with the investigation commit `8698e4f` brought forward. Sync code only: `src/sync-moves.mjs` (new), `src/sync-crdt.mjs`, `src/sync-buckets.mjs`, `src/sync-outbox-v3.mjs`. No server, schema, migration or deployment change.

## Cases
Two devices start with "Alpha one.", "Beta two.", "Gamma three.". One moves Gamma to the top. The other edits Gamma in place. Before this change the edit landed after "Beta two." in both delivery orders. Expected and now tested: "Gamma three, edited." at the top on both devices. Also covered: deleting words, prefixing and appending inside the moved paragraph, deleting the whole moved paragraph, moving a block down, editing a paragraph that did not move, repeated identical paragraphs, a third device receiving updates in several orders, an editor that cannot relocate, and the device outbox queueing the relocation.

## Decision
The owner chose "Record moves, relocate edits" over per-block identity on 13 December. A Page body stays one Y.Text, so Enter splits, joins and older apps keep working unchanged.
- When a save is a pure reordering of blank-line separated blocks, the writer performs each move as delete plus insert and records it in the bucket's `moves` Y.Map: the CRDT ids of the original characters and of the copy, their separators, and the mover's state vector for that text's clients (`seen`).
- Every recorded move maps originals to copies, and chains are followed to the live copy, so a block moved twice still receives the edit. When two moves copied the same characters, the smaller key wins on every device; the other copy is deleted and edits typed into it follow the winner.
- A device relocates only its own characters (client ids in outbox `meta.clients`, kept across restarts) that the mover had not seen. An original author whose text was merely moved emits nothing. Each relocation is written under a one-off client id, recorded as a move, and sent as that transaction's update only.
- Deletions of an original made before the move arrived, other than by a move this device knows, are repeated in the copy (block moves only).
- Relocations stay out of the local copy ('L') until adoption, so local clocks never collide. Edits saved after receiving a move but before adoption are relocated when queued.
- Each text keeps its newest 64 move records. Saves that mix a move with text changes keep the ordinary character diff.
- Older apps and the server ignore the `moves` map. They neither record nor relocate, which is today's behaviour; no text is lost.
- Rollback: revert the commit. Recorded moves stay as inert map entries.

## Verification
Owner review on 0979ac9 found four failing cases: same move on two devices erased the paragraph, the original author relocated an existing suffix, a block moved twice misplaced the edit, and an edit saved before adoption was lost. These cases are now `tests/pages-move-review.test.mjs` (5 pass). `tests/sync-moves.test.mjs` (10 pass) adds restart with a new session client, a retried response, and bounded records. `tests/pages.test.mjs` 12 pass. Full `npm test`: 1,091 pass, 0 fail. `tsc --noEmit` passed. No device, staging or signed-in testing yet.

## Follow-up
- The moving device shows the edit in the old place until the editing device's relocation arrives (one sync round when both are online).
- Not relocated: edits written by older apps or by the server (AI apps), concurrent formatting on the moved text, and edits older than a text's newest 64 moves. Text is never lost in these cases.
- The v2 sync path records moves but does not relocate.
- Mixed-client review on staging: one current and one older app, both signed in, before a production release.

## Dashboard
Pending: this session could not confirm access to the test account's Agent desk. Integration should mirror this ID and mark the production blocker as fixed pending staging verification.
