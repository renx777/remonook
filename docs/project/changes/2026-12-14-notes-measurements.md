# 2026-12-14-notes-measurements

## Scope
Notes scroll follow-up on perf/notes-render-dec14 from 25aaf1d85a626ded97e045f3cc1ea7ac1060aad7. The app tree matches aaef623cd7c2a1e940520c9e9de16e4d82d905dc used in the comparison.

## Cases
Scrolling into a fresh window mounts new rows. Previously, learning a height equal to the rendered estimate still recomputed the entire outline. Prevent that redundant commit without delaying actual row growth from typing or images.

## Decision
Cache all measurements as before. Compare with the committed numeric layout height before scheduling a render. Any mismatch still updates immediately. No data change. Revert the observer guard to restore eager commits if rows overlap.

## Verification
The React Profiler test caught a redundant commit on the unmodified source. It checks that new rows mount, equality causes no additional commit, and a subsequent resize moves the next row. Independent static review found no blocking issues.

Five ABBA cycles in fresh Linux Chromium 156.0.8078.79 sessions, one process at a time. Build each variant locally with VITE_REMO_ENV=local and Node 24 and serve dist. Set PERF_URL to the loopback URL and run PERF_SCROLL_ONLY=1 node scripts/e2e-interaction-performance.mjs for each sample. 6,000 guest notes, 80 tags, 1440 × 1000, 4× CPU throttling, profiler enabled, 100 frame-driven 42px steps per run. An extra geometry check 200 ms after profiling confirmed 4200px travel, viewport coverage and rows adjoining within 1px in all runs.

| Variant | Median frame ms by run | p95 ms by run | Frames over 50 ms by run |
| --- | --- | --- | --- |
| baseline | 25.6, 25, 22.4, 23.4, 29.8, 26.2, 29.6, 21.8, 24.9, 36.9 | 74.5, 96.7, 72.4, 95.4, 91.4, 91.3, 103.2, 91.1, 84.6, 146.6 | 27, 29, 25, 28, 31, 29, 36, 32, 30, 43 |
| candidate | 17.3, 16.4, 16.9, 17.6, 19.9, 17.1, 16.5, 17.6, 17.9, 17.7 | 86.2, 77.6, 92.3, 90.3, 128.3, 87.1, 91, 89.8, 83.4, 88.9 | 26, 23, 23, 23, 24, 24, 22, 24, 24, 24 |

Median of run medians fell from 25.3 to 17.45 ms. Frames above 50 ms fell from 310 to 237 per 1,000. Median run p95 was 91.35 vs 89.35 ms, too close and variable to conclude a tail improvement.

## Follow-up
Profile the slowest frames separately. Check typing fidelity and large Pages next. Physical touch, image-heavy outlines and native performance are unverified.

## Dashboard
Verified under the same ID in the development Change log.
