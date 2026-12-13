# Performance backlog — parked by the owner

Parked on 30 November 2026 while Pinboard was implemented. The owner resumed
items 1 and 2 on 1 December; the remaining items stay parked.

1. Completed: first Calendar opening — profiled daily notes, task planning and agenda readiness.
2. Completed: first Dashboard opening — profiled module loading, grid and widget initialization.
3. Broader mobile loading/focus/layout-shift and keyboard transition checks.
4. Real Android validation of typing, long bullets, scrolling, startup and view switches.
5. Heavy-content performance: image-rich notes, large collections, PDFs and previews.
6. Repeat the pilot warning budgets on a stable runner and calibrate them before enabling CI gates. See the [baseline and warning report](performance/baseline-2026-12-12.md).
7. Release consolidation/review and coordinated native staging builds. Production
   remains parked and requires separate authorization.

Completed measurements and limitations remain in INTERACTION-PERFORMANCE.md;
verified application releases remain in ENVIRONMENTS.md.

## Stabilization resumed 14 December

[Notes measurements](project/changes/2026-12-14-notes-measurements.md) show fewer slow frames on synthetic text. Trace the remaining long frames. Next verify keystroke fidelity, large Pages, startup, dialogs, image collections and mobile keyboard transitions. Calibrate regression budgets with independent matched runs.
