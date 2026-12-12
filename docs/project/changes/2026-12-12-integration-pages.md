# 2026-12-12-integration-pages

## Scope

Web staging integration of [selection formatting](2026-12-12-selection-formatbar.md) and [Pages Phase 3](2026-12-12-pages-advanced.md). See the [deployment ledger](../../ENVIRONMENTS.md#pages-and-selection-formatting) for commits and runs.

## Cases

Selecting outline text should open the formatting bubble on desktop. Phones keep the edit dock. Pages should preserve Markdown, undo and flashcard sources while supporting new layout tools, movable blocks, callouts, table controls and image placement.

## Decision

Merged PR 212 first. Reviewed PR 213 at 9652fe6 including both block modules, declaration of the two already locked Tiptap packages and stored-body reconciliation. Merged updated main into the Pages branch, retaining both handover sections. The sole conflict was in the handover. The combined head faf2dd4 passed CI before merging. The owner requested this integration directly. The Pages author had reported a connector issue, so integration reconciled the project log from the PRs. PR 214 stays with its performance owner.

## Verification

Confirmed that both reviewed heads are ancestors of main and its tree matches the tested combined revision. The packaged local build and desktop and phone-width guest runs of e2e-selection-formatbar and e2e-pages passed with the Pages formatting, flashcard and long-document options enabled.

## Follow-up

Physical touch drag, screen readers and signed-in cross-device editing remain separate checks. Preserve the two feature records and this integration entry during subsequent handover updates.

## Dashboard

Verified the integration entry in Session messages, Change log and Release history after main CI, the staging workflow and the deployed guest browser checks passed.
