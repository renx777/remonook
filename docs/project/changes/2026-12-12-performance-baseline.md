# 2026-12-12-performance-baseline

## Scope

Performance Phase 1 started on `feature/performance-baseline` from `56206836dfb52d1533eb5b462242bde69a904005`. The [benchmark plan](../../performance/baseline-2026-12-12.md) records fixtures, readiness criteria, sampling and how to calibrate warning budgets.

## Cases

Separate populated reload, first view opening and repeat navigation. Use the same dataset and CPU settings across comparisons. Measure dialogs, scrolling, typing, Grid and Pages with action-specific readiness checks. Keep physical-device results distinct from desktop Chromium at phone width.

## Decision

Start with existing synthetic guest harnesses, capture raw pilot timings and use consistent browser and build settings. Preserve the established typing target for the matching scenario. Use advisory warning limits from the observed range. Repeat on a stable runner before enabling CI gates. Pages work can continue independently of this benchmark.

## Verification

Verified the existing claim through the live Agent desk and GitHub with zero ownership warnings. Created a separate clean worktree on the current main commit. The local packaged build passed with a 4 GB Node heap after the default heap failed. All nine Chromium runs completed. Across three desktop runs, median first and repeat opening times were 1006 and 502 ms for Calendar and 556 and 240 ms for Dashboard. Desktop Notes scrolling had a median p95 frame interval of 125 ms. These are throttled synthetic timings with profiling enabled.

On December 13, all six supplemental Chromium contexts passed on the same source build. The harness verified the cache distinction by asset transfer, imported and reopened 1,000 Markdown blocks, opened a 300-item Grid and retained all 57 typed characters in both Notes and Pages. The warning report ran on the archived samples. Notes scroll-only profiling measured 199 ms p95 and 50 of 100 frames over 50 ms. Chromium program work and the outline scroll handler were the largest profile attributions. Imported updated main at `5c9088fe4363551d812ab79e52d866ee8bd02225` while retaining Pages, selection and reading themes handovers.

## Follow-up

Extend coverage to the matched flashcard typing fixture, dialog focus, signed-in saves and physical-device input, scrolling and startup. Use a Chrome timeline trace to attribute the scroll tail before changing outline code. Review [PR 214](https://github.com/renx777/remonook/pull/214) and calibrate warnings on the same runner across two independent passes.

## Dashboard

Verified the Agent desk claim and checkpoint under Session messages. Updated the matching summary under RemoNook Development → Change log with the six supplemental runs, scroll profile and follow-up.
