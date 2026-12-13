# 2026-12-13-pages-move-relocation

## Scope
Fixes the Pages concurrent-edit production blocker from [2026-12-13-integration-readiness](2026-12-13-integration-readiness.md) and [2026-12-13-pages-concurrent-move](2026-12-13-pages-concurrent-move.md). Branch `claude/project-thread-8fxju1` from main `53d1e47`, with the investigation commit `8698e4f` brought forward. Sync code only: `src/sync-moves.mjs` (new), `src/sync-crdt.mjs`, `src/sync-buckets.mjs`, `src/sync-outbox-v3.mjs`. No server, schema, migration or deployment change.

## Cases
Two devices start with "Alpha one.", "Beta two.", "Gamma three.". One moves Gamma to the top. The other edits Gamma in place. Before this change the edit landed after "Beta two." in both delivery orders. Expected and now tested: "Gamma three, edited." at the top on both devices. Also covered: deleting words, prefixing and appending inside the moved paragraph, deleting the whole moved paragraph, moving a block down, editing a paragraph that did not move, repeated identical paragraphs, a third device receiving updates in several orders, an editor that cannot relocate, and the device outbox queueing the relocation.

## Decision
The owner chose "Record moves, relocate edits" over per-block identity on 13 December. A Page body stays one Y.Text, so Enter splits, joins and older apps keep working unchanged.
- When a save is a pure reordering of blank-line separated blocks, the writer performs each move as delete plus insert and records it in the bucket's new `moves` Y.Map: the CRDT ids of the original characters and of the copy, plus their separators.
- When a device receives a move it had not seen, it relocates its own concurrent characters (recognised by the client ids recorded in outbox `meta.clients`) to the matching place in the copy, and repeats in the copy any deletion of the original it already had. Only the author relocates its characters, so nothing is duplicated. The relocation is queued like a local edit and sent as that transaction's update only.
- Saves that mix a move with text changes keep the ordinary character diff (no regression).
- Older apps and the server ignore the `moves` map. They neither record nor relocate, which is today's behaviour.
- Rollback: revert the commit. Recorded moves stay as inert map entries.

## Verification
`node scripts/prepare-tests.mjs`, then `node --test tests/sync-moves.test.mjs` (8 pass) and `node --test tests/pages.test.mjs` (12 pass, including the previously failing exact-result regression). Sync, cloud and recurring-sync suites: 102 pass, 1 fail. The failure ("local sync carries bookshelf originals separately from note attachments") also fails on unchanged main `53d1e47`. `npm run build` (including `tsc --noEmit`) passed. Full `npm test`: 1,078 pass; the 6 failures needed a build and pass after it (production, reader-loading and seo suites: 13 pass). The local-sync bookshelf test passed in the full run. No device, staging or signed-in testing yet.

## Follow-up
- The moving device shows the edit in the old place until the editing device's relocation arrives (one sync round when both are online).
- Not relocated: edits written by older apps or by the server (AI apps), concurrent formatting on the moved text, and a block moved twice before the editor syncs. Text is never lost in these cases.
- Move records are kept indefinitely; add pruning once acknowledged by all known devices.
- The v2 sync path records moves but does not relocate.
- Verify on staging with two signed-in devices before a production release.

## Dashboard
Pending: this session could not confirm access to the test account's Agent desk. Integration should mirror this ID and mark the production blocker as fixed pending staging verification.
