# 2026-12-14-stabilization

## Scope
Integration resumed on integration/astra-dec14 after the temporary integration work on PR 219. At resumption origin/main and the staging marker agreed on 53d1e476154ad070da3e6086449f8b35e2078802. CI 49119604249 and staging 49119604263 passed there. No outstanding transfer from the temporary coordinator was found in the private handoff list.

## Cases
- Performance. Verified 80b3072839f774160de2d83e5a2fe4001a7b166b (feature/performance-baseline) within integration/performance-baseline aaef623cd7c2a1e940520c9e9de16e4d82d905dc. Kept both handovers and verified unchanged benchmark sources. Accepted the actual offer, merged PR 219 at 25aaf1d85a626ded97e045f3cc1ea7ac1060aad7 and verified PR 214 merged. No production runtime change.
- Pages. PR 220 on claude/project-thread-8fxju1 at 0979ac9945087fd0e58dcf5dd157ee2730bd186b improves the exact 8698e4f case but fails independent safety checks. Hold it and production.

## Decision
Do not ship relocation based on client ownership alone. Two movers interpret each other's deleted source as a user deletion. The orphan traversal can include preexisting suffixes on the original author. A repair can depend on remote IDs absent from local L before adoption. Further writes can reuse clocks and disappear even though a durable batch exists. Require causal identification of edits, deterministic handling of duplicate and chained moves and correct rebasing while adoption is deferred. Keep automatic recovery, undo, outbox and version compatibility. No user conflict choices.

## Verification
- Baseline advisory report produced 36 metrics. 78 focused tests passed on the integration tree.
- Original Pages and move suites passed 20 cases at the candidate. Copy [the independent suite](../research/pages-move-review.mjs.txt) into tests/pages-move-review.test.mjs **in a disposable worktree at the candidate**, run node scripts/prepare-tests.mjs then node tests/pages-move-review.test.mjs. Four of five failed. Concurrent identical moves lost Gamma even after replay. Idle author received a corrupted reorder. A second move misplaced punctuation. Typing between receipt and adoption vanished. Two other editors adding emoji and punctuation preserved a unique passage anchor in both orders.
- A save/load probe using fake-indexeddb also lost a trailing exclamation mark on the received projection and server. An unexpected acknowledgement separately allowed bucket writes on main. See PR 221 for that smaller independent fix.
- Reviewer probe alternating a 35-character Page between two orders grew its encoded bucket from 1,124 to 228,836 base64 characters over 1,000 moves. One record per move. An 8,000-character suffix took 1.09–1.59 seconds on the original author versus 5–10 ms on a neutral receiver. These are synthetic diagnostics. Bound record size and traversal cost, test compaction against offline writers and restrict move handling to intended content.

## Follow-up
- Require repeated delivery after restart, mixed-version and server writers, offline reconnect, concurrent formatting/deletion, duplicate passages and flashcard anchors. Signed-in multi-device Pages and physical tablet input, zoom, selection and screen readers remain open. Park captions, spans and multilingual counting.
- Performance next steps in order are Notes scrolling, typing fidelity, large Pages, startup, popups, image grids, mobile keyboard and calibrated regression budgets. Pair measurements on matched sources and devices.
- Recovery after interruption starts with a fresh complete private export and live readiness check, then verify every unmatched PR individually. The merged Pages assignment still lacks genuine adoption. Keep Phase 3 automation off.

## Dashboard
Verified the change ID, follow-up assignments and release blocker in the confirmed development outline.

## Read-only adoption safeguards
The deployed branch could be correctly detected as merged while the report gave no attention warning about missing adoption. Persist evidence of valid claims through release in the in-memory report, separate from current ownership. Include unregistered open PRs in pairwise file comparisons and label verified unmatched merges. Nine desk tests passed including invalid claims, release and three-way overlaps. This hardens the existing check only. Never use it to launch agents or authorize a release.

## Independent follow-up on PR 220

At a04deab52a9cdcc757fc40e7fefaf6171063d1d2 on claude/project-thread-8fxju1 the original 27 Pages and move tests passed, including all five prior review cases. The revised algorithm records causality and limits retained move records to 64 per text. It still needs mixed-client and server-writer coverage, retention tests across long offline gaps and verification with the atomic fix in main.

The [new test](../research/pages-reorder-replay.mjs.txt) runs against that candidate. In a disposable checkout install dependencies, run node scripts/prepare-tests.mjs, append the file to tests/pages-move-review.test.mjs and run node tests/pages-move-review.test.mjs. It compares 24 × 24 permutations and two deterministic tie orders. Of 1,152 combinations, 168 fused paragraphs and 268 had incorrect spacing. No divergent outputs or lost words were observed in this matrix. This is an exhaustive synthetic case count, not a user failure rate.

Starting with Alpha, Beta, Gamma, Delta, one editor swaps Beta and Gamma while the other reverses all four. With ascending move keys both replicas converge on an empty leading block, BetaDelta, Gamma, Alpha. Replay keeps the fused paragraph. Treat paragraph separators as part of the move invariant and test duplicate delivery, three writers, flashcard anchors, formatting and pending adoption before merging. Keep production blocked. Never normalize arbitrary user whitespace to mask this.

## Consolidation and readiness

- [PR 222](https://github.com/renx777/remonook/pull/222) at feabc272e2d0ca31db651dba9823734e29d77876 included [PR 221](https://github.com/renx777/remonook/pull/221) at 5cce2dab9abcf236cf6d8aee476855138f742f3a on fix/atomic-sync-receive and [Notes](2026-12-14-notes-measurements.md) on perf/notes-render-dec14. Both runtime changes were independently reviewed. Retained all handover sections. Main d7d86c9613b5acc78dc68882ed43f19c593567b2 has the identical tree. GitHub closed PR 221 as merged. No move relocation code is in this release.
- On the isolated rollback branch, an initial local suite lacked a packaged build and had subprocess failures. The combined local build then passed all 1,079 tests with no skips and project memory checks passed. PR and main CI passed. [Staging ledger](../../ENVIRONMENTS.md#stabilization--14-december-2026).
- Readiness exit 2 correctly retained the missing opus/pages adoption, identified 219 on main and reported unregistered overlaps, including the deliberate inclusion of 221 within 222. Verify main again before resuming. The private roster still describes the earlier wave. The integration role sent follow-up requests, no worker acceptance inferred. Production, automatic agent launches and live write automation remain disabled for this work.

## Typing follow-up

Ran scripts/e2e-supplemental-performance.mjs with PERF_RUNS=1 in order baseline, candidate, candidate, baseline, baseline, candidate. 25aaf1d and d7d86c9, Linux Chromium 156.0.8078.79 with 4× CPU slowdown. Each invocation used desktop and phone-width guest contexts. All 12 retained the exact 57 characters in each editor, reopened 1,000 blocks, exercised 300 grid entries and verified cache transfer. Median of three runs per cell, milliseconds from beforeinput to animation frame. Recheck before treating a difference as causal.

| Context | Notes median | Notes p95 | Page median | Page p95 |
| --- | --- | --- | --- | --- |
| Desktop baseline | 43.9 | 81.3 | 114.8 | 166.6 |
| Desktop candidate | 36.8 | 59.2 | 123.7 | 217.0 |
| Phone width baseline | 38.1 | 64.1 | 124.4 | 240.7 |
| Phone width candidate | 36.1 | 60.2 | 129.0 | 191.4 |

Investigate the desktop Page tail. A separate local probe timed editor.getMarkdown() during the 57-character fixture and a 500 ms settle. It saw 58 calls taking 1,233 ms total on desktop and 1,401 ms at phone width. Only one repeated document identity each. Profile full serialization and transaction rendering before changing persistence. Test undo, remote updates, IME and pending writes. Avoid deferring durable edits. These are simulated widths, not device results.

## Release decision

Hold production. Signed-in generic sync, rollback-path tests and guest coverage cannot establish concurrent Pages safety. Require exact signed-in cross-device paragraph and anchor tests, mixed clients, accessibility and physical input checks. Validate all native packages on actual devices before promoting. The owner must approve the exact tested release independently. No production infrastructure changes authorized.
