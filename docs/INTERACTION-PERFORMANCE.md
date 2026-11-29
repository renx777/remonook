# Interaction performance audit

29 November 2026. The audit covers Settings, command search, outline options,
outline scrolling, row measurement, breadcrumb updates, connection counts and
mobile popover viewport handling. It also checks existing collection rendering,
media loading and application bundle boundaries.

## Measurements

Local packaged staging build, Chromium, 1440 × 1000, synthetic guest workspace
with 6,000 top-level notes and 80 tags, 4× CPU throttling. Each run opens Settings
seven times and scrolls 100 frames at 42 pixels per frame. These are lab samples,
not field INP or a guarantee for a particular phone. The timings measure the next
animation frame after DOM visibility, not completion of the entrance animation.

| Measurement | Before | After |
| --- | --- | --- |
| Scroll frame interval, median | 58.9 ms | 17.0 ms |
| Scroll frame interval, 95th percentile | 84.0 ms | 73.9 ms |
| Settings, first opening | 213.7 ms | 321.6 ms |
| Settings, median of subsequent openings | 123.2 ms | 122.0 ms |

The scroll median improves by about 71%. Expensive frames still occur when new
rows mount and measured heights replace estimates. Modal timing varies and the
cold Settings opening regressed in this sample. No modal speed improvement is
claimed. An experiment removing backdrop blur did not produce consistent gains,
so the visual treatment is retained. Parallel builds/tests distort these timings;
run the benchmark without those workloads for comparisons.

## Changes

- Outline scrolling retains a 300px overscan window and updates it after 150px of
  movement. Native scrolling continues between updates. Large jumps immediately
  select a new window. This reduces React reconciliation, row measurement and
  full layout rebuilding during small scroll increments.
- Viewport selection uses binary search through sorted row positions. It keeps
  an offscreen editor mounted, retains outline order and leaves the complete
  filtered outline available to selection and keyboard commands.
- Breadcrumb scrolling runs after navigation changes instead of in a ref callback
  that reads geometry during every app commit. It no longer forces layout during
  unrelated modal and status updates.
- Connections memoizes backlink and mirror counts by immutable note snapshot and
  target. Opening another UI surface no longer repeats those document scans.
- Mobile popovers retain their viewport state when keyboard/viewport events
  report identical dimensions. Actual height and keyboard offset changes still
  resize the sheet.

## Validation and reproduction

Run a staging build, serve dist on localhost, then run
`node scripts/e2e-interaction-performance.mjs`. Set `PERF_URL` to another local
port and `CHROMIUM_PATH` when needed. The script uses a new guest browser context,
prints timings and saves a Chrome CPU profile to
`/tmp/remo-interaction-profile.json`. It never accesses a signed-in account.

A separate browser acceptance check passed on desktop and a 390 × 844 phone
viewport with 3,000 variable-height notes. It covered large scroll jumps,
returning to the top, visible-row coverage, retaining an offscreen editor and
absence of uncaught browser errors. Unit coverage compares window selection with
the previous full filtering behavior for boundaries, variable heights, deleted
targets and editors before/inside/after the window. Existing outline, editor,
visibility, modal and keyboard regression checks also pass.

## Remaining findings

- Cold modal opening needs further work. Native dialog activation and the parent
  application's render/commit still contribute latency under CPU throttling.
  Isolating modal state from the workspace render is a larger change that needs
  explicit callback and context ownership to preserve current editor behavior.
- The main application chunk is approximately 4.6 MiB before compression. Emoji
  catalog metadata is eagerly imported and prepares search equivalents at module
  evaluation. Separating catalog loading from saved-emoji rendering would reduce
  cold startup work, but needs an asynchronous catalog contract and offline checks.
- Collection cards and table rows already use content visibility. Note images
  and emoji posters already load lazily; embedded media requires explicit loading.
  Those protections were retained.
- This audit does not measure real Android/iOS WebView frame times, real-account
  cloud latency, PDF page rasterization, or field Core Web Vitals. Phone checks
  emulate viewport and touch behavior on desktop Chromium.
