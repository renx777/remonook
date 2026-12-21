# Issues and regression checks

| Scenario | Disposition | Test or action |
| --- | --- | --- |
| Missing attachment delays local text edits or large file exceeds transport limit | [Phase 2 transfers](changes/2026-12-20-local-sync-files.md) | Verify restart, hash and network interruption on native devices |
| Missed workspace relay or failed local send | [Phase 1 recovery](changes/2026-12-19-local-sync-recovery.md) | Repeat three-device and restart tests on real Wi-Fi |
| Rejected acknowledgement changed received buckets | [Atomic rollback candidate](changes/2026-12-14-atomic-receive.md) | Verify rejected and valid retry in sync-receive-atomic.test.mjs |
| Concurrent Pages move and edit | Production blocker · [exact regression](https://github.com/renx777/remonook/commit/8698e4f94c0187dd643cca92883e426715de7b12) | An edit can land on a neighboring paragraph. Verify exact output in both delivery orders, including duplicate paragraphs and legacy clients. |
| After creating a flashcard, typing replaces the selected source | Fixed on staging in adbcf62. Selection stayed active after save. | Make a card from a heading, type, open the source from Study Desk. The heading should remain highlighted. |
| Undo changes the wrong page | Fixed on staging in a0df56f. Workspace history could affect another page. | Edit A then B. Undo in A and verify B is intact. |
| Long page jumps when opening forms | Fixed on staging in a0df56f | Open Link and flashcard near the end. Keep scroll position and verify Contents headings clear the toolbar. |
| Word counts for languages without spaces | Uses Intl.Segmenter when available, whitespace fallback otherwise | Compare multilingual passages before changing segmentation. |
| Unexpected Trash moves in an earlier sync run | Watch item in the [release review](../RELEASE-CANDIDATE.md). Subsequent main runs in that report retained notes. | Investigate any recurrence before release. Never restore or delete account data as a test. |

A passing guest test covers its stated scope only. Reopen a row with evidence if a regression recurs.
