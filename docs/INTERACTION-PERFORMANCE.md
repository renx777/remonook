# Application interaction performance review

The [12 December baseline](performance/baseline-2026-12-12.md) records the consolidated web build pilot, setup and coverage still needed before setting regression budgets.

## Measured scenario

Before and after use the production build in Chromium at 1440 × 900, with 4× CPU throttling and a fresh synthetic workspace of 3,300 bullets (3,000 notes, 300 of them questions with answer children). Typing uses 59 characters at a requested 45 ms interval. Keydown-to-next-animation-frame is a responsiveness proxy, not an INP measurement or a device-wide guarantee. Long tasks and Chrome performance counters are collected over the same scenario.

| Measurement | Before | After |
| --- | ---: | ---: |
| Median keydown to next frame | 120 ms | 48 ms |
| 95th percentile | 210 ms | 68 ms |
| Maximum | 309 ms | 119 ms |
| Long tasks during the typing sample | 60 | 19 |
| Layout count during sidebar close | 8 | 3 |
| Layout duration during sidebar close | 39 ms | 8 ms |

These are controlled local samples. They do not measure actual user accounts, mobile hardware, or network latency.

## Findings and changes

- Ordinary text/formatting edits ran the complete structural normalization path. The new content-only update keeps the validated hierarchy, propagates content to mirrors, updates note timestamps, and refreshes derived flashcards when the changed content belongs to a question or deck. Structural commands still use full normalization. Differential tests compare both paths, including schedules and exclusions.
- Inline emoji context recreated its map and matcher whenever the parent supplied a new insertion callback. The stable provider now retains that catalogue and calls the latest insertion callback through a ref. Picker search indexes are built on demand and reused across editor mounts.
- Link suggestions sorted the workspace while closed. They now run only while requested. Link breadcrumbs, outlines, sidebar trees, and pane headers share read indexes keyed by immutable snapshots; generic mutable domain callers retain uncached indexing.
- Search queries were parsed for every candidate note. Their compiled groups are now reused. Ordinary editing avoids creating an unused search index.
- Row measurement observers reconnected and measured every visible row on each character. Persistent observers now report actual size changes, with explicit measurement retained for attachment, width, and fallback paths. Estimated offscreen heights are reused per node and layout width.
- Sidebar width and padding animations repeatedly resized the outline. The sidebar now slides via transforms, and the main pane performs one layout change with a compositor position animation. Rapid reversals, reduced motion, and keyboard focus return are handled without remounting the editor. Save/sidebar shortcuts also work while editing.
- Saving now avoids serializing unchanged record objects for comparison. The editor reuses serialized ProseMirror content for the same immutable document. Code and tag decorations cache unchanged documents, and unchanged code readers are memoized.
- Broad `transition: all` rules were narrowed to visual color properties. Calendar note badges reuse the current index and reminder list.

## Safety and validation

No delayed text publishing or increased save debounce was introduced. Document refs still update synchronously, and local persistence, operation journaling, v2 CRDT outbox/acknowledgements, and cloud retry behavior retain their existing paths. Errors still report saving failures.

Regression coverage includes content-update equivalence, formatting, mirrors, review schedules, backups, immutable index reuse, emoji context freshness, syntax decoration reuse, editor selection, image layout, and focused-editor cloud updates. Chromium acceptance checks cover 320, 393, 768, 850, and 1440 pixels, including Japanese IME composition, rapid sidebar toggles, caret stability, reduced motion, undo/redo, mirrored typing, quick search, and split panes.

Release to staging first. Physical device and real-account latency can vary; production remains a separate release.

## Follow-up: keeping input ahead of surrounding views

The next target is median keydown-to-next-frame below 30 ms and p95 below 50 ms in the same throttled scenario. ProseMirror updates the editable DOM and the authoritative workspace synchronously. React transitions let surrounding note views yield to input; this adds no debounce to publishing text, saving, or the durable outbox. Controlled title inputs retain synchronous React updates.

Editor reconciliation reads the authoritative current node. An intermediate React render can contain an older text echo; applying that echo would overwrite newer typing and move the caret. A deterministic regression test reproduces this case and checks that genuine external updates still apply. Browser acceptance also types 180 characters without delay, then immediately splits the bullet and saves.

Unchanged rich-text readers and icons now use React memoization. Content-only flashcard refreshes derive answers only for affected ancestor IDs, including mirrored instances. Full structural mutations retain complete derivation. Differential tests cover blank-question activation/deactivation, nested FLAT/TOPICS decks, exclusions, mirrors, and scheduling.

Final production-build samples retain the same 3,300-bullet fixture, 59-character input, 45 ms requested input interval, and 4× CPU throttling. Desktop width is 1440 pixels; the mobile layout sample is 393 pixels and remains desktop Chromium rather than physical mobile hardware.

| Edited content / layout | Median | p95 | Maximum | Long tasks |
| --- | ---: | ---: | ---: | ---: |
| Ordinary note, desktop | 17 ms | 23 ms | 44 ms | 0 |
| Question, desktop | 23 ms | 31 ms | 85 ms | 1 |
| Answer child, desktop | 25 ms | 32 ms | 70 ms | 1 |
| Ordinary note, mobile layout | 22 ms | 30 ms | 76 ms | 1 |

All four samples meet the median/p95 target. Occasional longer frames remain; these samples are not a promise for all devices or workspaces. The earlier implementation remeasured at 46 ms median and 65 ms p95 for ordinary notes in this session. The follow-up passes all 80 test files and the production build; browser checks cover rapid input and immediate split/save, controlled titles, IME, focus stability, mirrors, undo/redo, quick search, split panes, and reduced motion at 320–1440 pixels.


## Modal and scrolling audit — 29 November 2026

29 November 2026. The audit covers Settings, command search, outline options,
outline scrolling, row measurement, breadcrumb updates, connection counts and
mobile popover viewport handling. It also checks existing collection rendering,
media loading and application bundle boundaries.

### Measurements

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

An additional idle-machine run returned 16.7 ms median / 70.1 ms p95 scroll
intervals, Settings at 191.5 ms cold and about 140 ms for repeat openings,
command search at 303.7 ms cold, and outline options at 162 ms cold. These
single popup samples identify remaining work; they are not before/after claims.

### Changes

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

### Validation and reproduction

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

### Remaining findings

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


## Popup, catalog and row-measurement follow-up

The follow-up includes the earlier buffered scrolling changes from PR #128.
Settings, keyboard shortcuts, command search and outline options now subscribe to
workspace-local UI state in small surfaces. Opening these controls and changing a
Settings section avoids a workspace render. Document changes still supply fresh
callbacks and data to open surfaces. Keyboard guards read current overlay state,
and the phone editing toolbar follows the same state.

Saved emoji rendering, attachment retention and backup checks use a lightweight
identity module. Full catalog search and provider download code load when needed.
Ordinary typing waits for a shortcode before loading the inline picker. A loading
message, bounded retry and temporary Enter/Tab handling cover the first chunk
load. Repairing missing saved artwork loads its validated catalog on demand.
Insertion restores focus after saving re-enables the editor.

Row refs and their measurement observer now survive viewport changes. Only newly
mounted rows are observed; leaving rows are unobserved. The existing explicit
measurement paths handle assets, reading size, width and environments without a
ResizeObserver. A regression test verifies observer reuse, unmounted-row cleanup
and height changes after scrolling.

### Controlled comparison

Baseline is commit `98fc98b`, which already contains the initial buffered-window
fix. Both builds use the same benchmark script, 6,000-note fixture, 1440 × 1000
viewport and 4× CPU throttle. Service workers are blocked for this rendering
comparison to exclude background offline-cache installation. This differs from
the initial audit protocol above. Separate acceptance checks exercise the real
service worker and offline behavior.

| Measurement | Baseline | Follow-up |
| --- | ---: | ---: |
| Settings, cold opening | 258.2 ms | 157.9 ms |
| Settings, median of six repeat openings | 159.4 ms | 101.9 ms |
| Command search, cold opening | 314.1 ms | 291.9 ms |
| Outline options, cold opening | 144.9 ms | 101.6 ms |
| Scroll frame interval, median | 17.0 ms | 19.2 ms |
| Scroll frame interval, p95 | 76.7 ms | 51.2 ms |
| Main application chunk, raw | 4.74 MB | 2.18 MB |
| Main application chunk, gzip | 1.16 MB | 0.69 MB |

These are single controlled runs. They support lower Settings latency and lower
scroll tail latency in this scenario. Median scrolling remains around 17–19 ms,
and command search still approaches 300 ms under throttling. The offline shell
continues to precache the catalog in the background. The bundle reduction lowers
initial module parsing and evaluation work.

### Verification

- Desktop/light and phone/dark emoji acceptance covers ordinary typing with no
  catalog module request, both artwork pickers, insertion, focus restoration,
  preferences, reload, offline saved-artwork reuse, Grid rendering and undo.
- A fresh guest session opens both pickers offline after shell installation,
  before either picker or the catalog had been opened online.
- Observer, overlay-isolation and full-catalog identity tests cover the new
  boundaries. Existing editing, modal, asset and sync tests cover integration.
- Phone-width scroll checks cover 3,000 variable-height rows, scroll jumps,
  returning to the top and retaining an editor outside the viewport.
- Real Android/iOS WebView timings, PDF rasterization and field Core Web Vitals
  remain separate measurement work. These checks use desktop Chromium.

## Command search follow-up — 30 November 2026

Profiling the 6,000-note command palette found repeated focus/scroll work during
modal opening, unnecessary full-text preparation for an empty query, and complete
long note bodies being rendered into visually truncated result labels.

Command search now uses a native modal dialog where supported, with the existing
Radix fallback. Focus uses native autofocus and an explicit prevent-scroll
fallback; Escape, phone Back, busy dismissal, focus restoration and handoff to
another modal retain their normal behavior. The selected option is explicitly
linked to the search combobox for assistive technology.

An empty query counts nonblank notes and returns the first 40 in existing storage
order without building a full-text index or starting a worker. Default rows are
deferred until after the input and actions commit. Deferred rows are scoped to
the current note snapshot; explicit queries never display unrelated default
results. Search continues across complete note bodies, while displayed labels
are bounded to 240 characters plus an ellipsis without splitting surrogate pairs.
The immutable snapshot index supplies note lookup. Worker tests cover stale
queries, changed snapshots, cancellation, load failure after clearing input, and
recovery without letting an old worker retire a new one.

### Controlled comparison

Baseline `a34af58` and this follow-up use the same guest fixture, 1440 × 1000
viewport, four openings, 4× CPU throttle and blocked service workers. Input focus
and first default-note readiness are measured on animation frames, separately.

| Measurement | Baseline | Follow-up |
| --- | ---: | ---: |
| Cold input focus | 222.1 ms | 113.7 ms |
| Cold default notes ready | 360.0 ms | 240.3 ms |
| Median of three repeat openings: input focus | 135.1 ms | 57.1 ms |
| Median of three repeat openings: notes ready | 223.3 ms | 117.6 ms |

These are controlled lab samples, not field INP or physical-phone timings.
`scripts/e2e-command-search.mjs` reproduces the benchmark with
`COMMAND_BENCHMARK=1`, and otherwise checks desktop/light and phone/dark guest
sessions: empty-query worker avoidance, keyboard navigation, selected-option
linkage, long-body search, original text preservation, source opening, Escape,
phone Back, focus restoration and modal handoff. The staging workflow runs the
functional checks against the deployed frontend. Component tests also cover
fallback dialog focus and moving the native dialog between portal containers.

## Large-note typing and caret visibility — 30 November 2026

The next audit used 6,000 child notes inside one notebook, with variable-length
rows, a 35-line bullet and 80 tags. The CPU profile found ordinary typing
rebuilding note lookups and running a full episode/track progress scan and sorted
index on each content edit. The earlier fast content path still did that work
for nested notes.

Content-only edits now share an ID-to-array-slot and mirror-slot index across
immutable snapshots with the same structure. They copy the bullet array and
replace only the source/mirror slots; ancestor traversal uses those slots.
Generic structural mutations get a fresh index. Exact source/target snapshot
pairs carry weakly held changed-row hints, so ordinary typing can skip the full
progress diff and sorted tree. Real episode/container edits still recount, and
generic callers retain the structural path. Nested weak keys avoid retaining
all earlier full snapshots through a typing chain. Timestamps, flashcard refresh,
authoritative publication, undo grouping, save scheduling and durable sync paths
retain their behavior.

The browser checks also reproduced a phone-layout bug: tapping near the top of
a tall bullet scrolled the whole row toward its bottom, moving the caret above
the viewport (about -934 px in this fixture). Editing now reveals the selection's
focus rectangle. The fallback preserves the visible portion of oversized rows.
Viewport resizing rechecks the caret against the outline, visual viewport and
mobile editing dock, without a per-character geometry read or reacting to
ordinary user scrolling. After the fix the tapped caret remains around 219 px
in this fixture.

### Controlled comparison

Packaged staging builds; baseline `c19e797`; isolated guest sessions; desktop
1440 × 1000 and phone layout 390 × 844; 4× CPU throttle; service workers blocked.
Each sample types the same 75-character sentence at a requested 45 ms interval.
Keydown-to-next-animation-frame is a responsiveness proxy, not field INP. Builds,
tests and other browser runs were stopped during the reported samples.

| Measurement | Baseline | Follow-up |
| --- | ---: | ---: |
| Desktop typing, median | 30.0 ms | 20.2 ms |
| Desktop typing, p95 | 42.5 ms | 27.1 ms |
| Desktop typing, maximum | 87.9 ms | 74.2 ms |
| Desktop typing, long tasks | 3 | 2 |
| Phone-layout typing, median | 31.2 ms | 20.2 ms |
| Phone-layout typing, p95 | 52.6 ms | 33.4 ms |
| Phone-layout typing, maximum | 89.0 ms | 79.4 ms |
| Phone-layout typing, long tasks | 9 | 3 |

Single samples show improvement in this fixture; occasional longer frames remain.
The phone layout runs on desktop Chromium. Real Android keyboard, WebView, touch
scrolling and device-speed measurements remain unverified.

### Reproduction and validation

Build staging and serve dist locally, then run
`CHROMIUM_PATH=/path/to/chromium EDITING_BENCHMARK=1 node scripts/e2e-large-note-editing.mjs`.
`EDITING_URL` chooses the local port; `EDITING_LABEL` labels the CPU profiles in
`/tmp`. The default functional run also allows staging.remonook.com and operates
only on new guest contexts. It checks rapid typing/save, undo/redo, tapping a tall
bullet, simulated keyboard viewport shrinking, composition input, offscreen
editor/selection retention, reload and adjacent image/child row geometry. Image
responses are fixtures; no external image service is needed. The staging
workflow runs these functional checks after deployment.

Differential tests compare fast and full content derivation for notes, questions,
answers, decks and mirrors. Added coverage checks shared slots across typing and
undo, fresh slots after structural edits, exact-pair progress hints, container
rename recounts, missing selection rectangles, keyboard/dock bounds and avoiding
scroll changes when another input owns focus. Existing validation, persistence,
editor, outline measurement and sync tests remain release gates.

A supplementary single sample kept an image visible while typing: the same
6,000-child fixture used a short second row and a mocked 480 × 320 SVG in the
third row. Desktop median/p95/max was 23/49/76 ms, and phone layout 24/37/109 ms.
This has no paired baseline and is not an image-performance improvement claim.
It shows remaining occasional tail frames despite the text-path gains. The
functional image/child geometry checks passed locally and on hosted staging.

Release verification: final staging build and all 857 tests passed locally and
in CI. The staging workflow passed every hosted acceptance step and all 22 sync
checks, preserving 5,186/5,186 baseline notes. See the release record in
ENVIRONMENTS.md for the exact application commit and workflow links.

## Startup and returning to views — 30 November 2026

The startup audit used a durable guest notebook containing 6,000 ordinary root
notes, 80 tags and 365 daily pages already attached to the Calendar hierarchy.
Each saved daily page previously ran the full hierarchy helper again: array
copies, repeated searches and date formatting happened even when no repair was
needed. The batch repair now indexes candidates once and skips valid chains.
Legacy/detached pages still use the existing repair behavior; differential tests
cover alias roots, competing canonical nodes and preserving custom headings.
A valid notebook returns its original bullet array without a migration copy.

Notes now retains its lazy catalog across view switches until its actual data
dependencies change. Returning to Notes from another view restores the current
branch instead of forcing the root. Explicit breadcrumb navigation still returns
to the root; clicking the already active desktop Notes destination also does so.

An account-scoped, in-memory cache retains up to 32 UI entries. It stores outline
scroll/anchor and measured row information, collection search and loaded-row
limits, and Dashboard/Calendar scroll. Saved row heights are reused only for
unchanged node identities; layout-width and reading-size handling still apply.
Views unmount normally, so hidden dashboards do not keep rendering or running
timers. This cache neither writes note data nor changes persistence, undo,
backups or sync. Account changes replace the cache. Entries can be evicted and
are not promised across reloads. Dashboard capture drafts already use the
existing account-local recovery path and retain that behavior.

### Controlled comparison

Baseline `0ec099b`; packaged staging builds on localhost; Chromium 1440 × 1000;
4× CPU throttle; fresh guest workspace; service workers blocked. Startup is a
reload from the populated IndexedDB notebook with browser assets already cached,
measured through the next animation frame containing the first note. It is not
a cold-network launch or field LCP. View timings start at navigation click and
end on the next frame with the destination surface present, not every widget or
image completing its entrance/loading.

| Measurement | Baseline | Follow-up |
| --- | ---: | ---: |
| Populated-notebook reload | 1,704.9 ms | 1,236.3 ms |
| First Calendar opening | 234.3 ms | 259.1 ms |
| First Dashboard opening | 417.6 ms | 416.7 ms |
| First return to Notes | 228.7 ms | 196.1 ms |
| Repeat Calendar opening | 170.1 ms | 169.8 ms |
| Repeat Dashboard opening | 100.6 ms | 89.8 ms |
| Repeat return to Notes | 207.8 ms | 148.7 ms |

These are single controlled samples. A subsequent desktop acceptance run reopened
in 1,358.9 ms, demonstrating normal variation. Startup and returning to Notes
improved in these samples. First Dashboard opening was unchanged, and first
Calendar opening regressed; no improvement is claimed for those cold view paths.
Physical-device timing, real-account cloud activity and cold-network launch
remain unverified. Existing lazy Dashboard loading is retained.

### Reproduction and verification

Serve a staging build and run `node scripts/e2e-view-performance.mjs`, with
`CHROMIUM_PATH` if required. `VIEW_URL` selects localhost, `VIEW_LABEL` labels a
CPU profile in `/tmp`, and `VIEW_ACCEPTANCE=1` adds view-state checks and a
300-item Grid collection fixture. `VIEW_PHONE=1` uses a 390 × 844 viewport and
mobile navigation. Functional runs may target staging.remonook.com, always in
new guest contexts; they never inspect signed-in notes.

Desktop and phone-layout checks cover Notes scroll restoration, returning to a
zoomed branch, explicit root navigation, Dashboard scroll and collection search
recovery. The staging workflow runs both layouts after its other acceptance
checks. Unit coverage checks bounded retention and account isolation, plus
calendar repair equivalence and the no-op migration path. Ordinary typing,
viewport measurement, collection, account, durable save and sync regressions
remain part of the full suite.

The full integration checks also found that opening a Mindmap overwrote the
Notes pane's scope even though Mindmaps has its own target. Those transitions
now leave the Notes scope alone. The Mindmap test verifies returning to the real
Notes branch and uses the breadcrumb when it needs the root explicitly.

Release verification: final CI passed all 859 tests, and the complete staging
workflow passed every hosted acceptance step and all 22 sync checks, preserving
5,403/5,403 baseline notes. The first workflow stopped because the older citation
test assumed Notes returned to the root; the test now uses the My notes breadcrumb
explicitly and preserves its original citation assertions. Desktop/light and
phone/dark review/citation checks and desktop/phone-width navigation checks passed.
See ENVIRONMENTS.md for the deployed commit, Worker version and workflow links.

## First Calendar and Dashboard opening — 1 December 2026

This follow-up resumes only the first two items in PERFORMANCE-BACKLOG.md.
The comparison uses packaged staging bundles, a fresh isolated guest context,
6,000 ordinary notes, 80 tags and 365 saved daily pages, Chromium at 1440 × 1000,
4× CPU throttling and blocked service workers. The baseline is `716c0cf`, the
Supertags release-record commit; its application is the staging release
`07e48d6`. The baseline is built separately with the same dependencies and
staging configuration. No signed-in notes are read or changed.

`VIEW_CONTENT_READY=1` extends `scripts/e2e-view-performance.mjs` to wait for
the Calendar timeline and all five default Dashboard widgets, then the next
animation frame. It captures a CPU profile for every navigation in `/tmp`.
The original shell-only measurement remains available, so historical numbers
are not silently redefined. Content-ready numbers must not be compared with
previous shell-only numbers. These are controlled navigation timings, not INP
or a physical-device guarantee; the localhost comparison does not simulate WAN
latency or a first-ever uncached application installation.

The profiles found synchronous layout caused by reading the outgoing outline's
scroll position during React's deletion commit, repeated daily-note indexing,
and Dashboard measuring/correcting a guessed initial desktop grid width. Cold
lazy-view fallback scheduling also added waiting time.

Changes:

- Track outline scrolling while mounted, save the cached position on unmount,
  and avoid redundant writes of zero or an already-restored position. Preserve
  the remembered anchor, row measurements, account isolation and search resets.
- Calendar shares the immutable snapshot index, builds an attachment-ID set once
  for date markers and retains its temporary empty-day projection across renders.
  Draft materialization, undo and persistence use the existing mutation path.
- Dashboard waits for ResizeObserver's real content-box width before mounting
  its grid. It never mounts desktop widgets at a guessed width on a phone.
  Browsers without ResizeObserver retain the measured-width/resize fallback.
- Desktop and mobile Calendar/Dashboard navigation uses a React transition with
  a persistent page Suspense boundary. The current page stays visible while
  the requested module loads, without keeping hidden pages or widget timers
  mounted. A later navigation wins over an earlier module finishing late.

Acceptance covers actual widget readiness, capture draft/DOM continuity while
resizing and entering/leaving layout editing, outline/dashboard scroll, branch
and collection-search restoration, and deliberately delayed first module loading
followed by a newer navigation. Existing calendar planning checks exercise
editing, timeline movement/resizing and undo on desktop and emulated phone.

Final desktop medians of three fresh-context runs:

| Destination | Before, ms | After, ms |
| --- | ---: | ---: |
| First Calendar | 517.1 | 451.9 |
| First Dashboard | 462.8 | 234.6 |
| First return to Notes | 273.1 | 270.8 |
| Repeat Calendar | 213.3 | 166.2 |
| Repeat Dashboard | 120.2 | 116.6 |
| Repeat Notes | 203.4 | 200.5 |

First Calendar improved by 13% and first Dashboard by 49% in these samples.
Startup was 1,362.2 → 1,399.4 ms; this change does not claim a startup gain.
Cold timings still vary: Calendar after ranged from 330.7–511.6 ms and Dashboard
from 204.8–514.4 ms. These results do not establish a hard latency budget.

One separate phone-layout sample (390 × 844, same 4× throttle) measured first
Calendar 526.5 → 383.2 ms and first Dashboard 463.1 → 231.7 ms. This is browser
emulation, not a real Android measurement. [Raw samples](performance/cold-views-2026-12-01.json).

Validation: full suite **908/908**, type check and packaged staging build passed.
The content-ready and extended state/loading acceptance passed on desktop and
emulated phone, as did calendar planning and large-note editing on both layouts.
No schema, sync protocol, durable outbox, account data or native widget code changes.

Reproduce against a locally served staging build:

```sh
VIEW_URL=http://127.0.0.1:5200 VIEW_CONTENT_READY=1 VIEW_ACCEPTANCE=1 \
  CHROMIUM_PATH=/usr/bin/chromium node scripts/e2e-view-performance.mjs
```

Use `VIEW_PHONE=1` for phone layout and `VIEW_LABEL` for distinct CPU-profile
filenames. Run timing comparisons without other builds/tests running.
