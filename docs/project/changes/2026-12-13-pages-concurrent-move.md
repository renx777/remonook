# 2026-12-13-pages-concurrent-move

## Scope

Local investigation on `investigation/pages-concurrent-move` at base `3387b6ef71b9228935621ca8a2b2a6913e7a51a3`. This branch intentionally contains a failing regression test. Keep it separate from the release until the sync design is decided.

## Cases

Two devices start with three paragraphs. One moves the third paragraph to the top. The other edits the third paragraph in its original position. After either merge order, the first paragraph should read “Gamma three, edited.”, followed by “Alpha one.” and “Beta two.”. Both projections instead read “Gamma three.”, “Alpha one.” and “Beta two., edited”. The original assertions required only convergence, presence of the word “edited” and relative order of the untouched text.

## Decision

`src/page-blocks.ts` moves the block by deleting and inserting it. `PageEditor.tsx` passes Markdown for a single body bullet. In `src/sync-crdt.mjs`, `editText` applies the character diff to one Y.Text per bullet. Text inserted at a new location has fresh CRDT identities. The concurrent insertion remains anchored to the original location. The receiver cannot reliably distinguish a move from deleting one paragraph and inserting a separate identical paragraph, especially with duplicate text. Changing the character diff or applying a positional replacement can shift the same failure to another paragraph.

Two design options need a compatibility decision.

1. Give each top-level block a stable identity, a content CRDT and a separate ordering register. Keep Markdown projection for export, backup and older readers. Specify initialization on legacy pages, concurrent moves, split/join and mixed-version writers before enabling it.
2. Record explicit move intent and stable source anchors alongside existing Markdown operations. Define deterministic replay for late, duplicate and concurrent updates, plus retention across compaction. Legacy writers sending only a text diff can still lose move intent. This needs a shared compatibility contract too.

The first option directly models reordering. Both require agreement across clients and any server projection. Preserve automatic convergence, durable offline updates and user text. Include repeated paragraphs and simultaneous edits of both the moved and stationary blocks in acceptance tests.

## Verification

Run `node scripts/prepare-tests.mjs` followed by `node --test tests/pages.test.mjs`. In the isolated worktree the focused data bundle was prepared with esbuild. Eleven tests passed and the exact-result regression failed in both delivery orders. Reproduction uses deterministic synthetic data, two client IDs and the shared bucket merge path.

## Follow-up

Integration should decide a block identity and compatibility strategy before approving concurrent moves for production. Verify actual signed-in devices after the synthetic case passes.

## Dashboard

Pending integration record. This local investigation has no remote writes. The integration owner can mirror the issue and the decision when reconciling the release.
