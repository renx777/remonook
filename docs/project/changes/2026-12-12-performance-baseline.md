# 2026-12-12-performance-baseline

## Scope

Performance Phase 1 started on `feature/performance-baseline` from `56206836dfb52d1533eb5b462242bde69a904005`. The [benchmark plan](../../performance/baseline-2026-12-12.md) records fixtures, readiness criteria, sampling and how to calibrate warning budgets.

## Cases

Separate populated reload, first view opening and repeat navigation. Use the same dataset and CPU settings across comparisons. Measure dialogs, scrolling, typing, Grid and Pages with action-specific readiness checks. Keep physical-device results distinct from desktop Chromium at phone width.

## Decision

Start with existing synthetic guest harnesses, capture raw pilot timings and use consistent browser and build settings. Preserve the established typing target for the matching scenario. Calibrate further budgets before enabling automated warnings. Pages work can continue independently of this benchmark.

## Verification

Verified the existing claim through the live Agent desk and GitHub with zero ownership warnings. Created a separate clean worktree on the current main commit. The local packaged build passed with a 4 GB Node heap after the default heap failed. All nine Chromium runs completed. Across three desktop runs, median first and repeat opening times were 1006 and 502 ms for Calendar and 556 and 240 ms for Dashboard. Desktop Notes scrolling had a median p95 frame interval of 125 ms. These are throttled synthetic timings with profiling enabled.

## Follow-up

Measure Pages typing, a large collection, a true cold-cache start and physical-device interactions in subsequent passes. Reconcile the small shared handover addition with Pages during integration.

## Dashboard

Verified the Agent desk claim and checkpoint under Session messages and the matching summary under RemoNook Development → Change log.
