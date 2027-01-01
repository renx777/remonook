# Continue here

Read [the logging procedure](PROJECT.md) and [agent rules](../../AGENTS.md) first. This is a dated snapshot. Check GitHub and staging again before changing code.

## 2027-01-01 · Pinboard password masks
[Mask pinned notes with a password](changes/2027-01-01-pinboard-password-mask.md) on claude/project-thread-u49bhr (PR 284 into feature/bullet-banners). A privacy screen, not encryption; reset needs an account re-sign-in. Live on web staging at 07718ff (run 53093171907). Rollback: restage feature/bullet-banners 5bbcb3c. Dashboard mirror pending.

## 2026-12-31 · Bullet banners

[Banner picker](changes/2026-12-31-bullet-banners.md) on feature/bullet-banners from 05f1dd8. Reversible banner style, custom colors and animated GIFs. Full backup and guest browser tests passed. Verify web staging before promotion.

## 2026-12-31 · Shared tasks

[Shared tasks](changes/2026-12-31-shared-tasks.md) on feature/shared-tasks-dec31 from staging 11b02ea. Local two-user simulation and 39 focused tests passed. Owner approved staging. [Web staging 405, Worker and D1](../ENVIRONMENTS.md#shared-tasks--31-december-2026) at PR 280 b53a63c passed the two-account browser and API checks. In-app reminders only. Physical devices remain unverified.

## 2026-12-31 · Tabs top bar on web staging
[Integration](changes/2026-12-31-tabs-top-bar-staging.md) `integration/tabs-top-bar-dec31` = Habits staging branch 1303370 plus tabs 20180d3. Roll back by redeploying claude/project-thread-7i8lcg.

## 2026-12-31 · Tabs in the top bar
[Tabs in the top bar](changes/2026-12-31-tabs-in-top-bar.md) on claude/project-thread-znywlo: owner chose option A; tabs no longer take their own row. Same review as slice 1. No production change.

## 2026-12-30 · Habits
[Habits release 1](changes/2026-12-30-habits.md) on claude/project-thread-7i8lcg, stacked on claude/project-thread-c9o0mq. Habits screen and Dashboard tab on top of Calendar trackers. 2026-12-31: Quiet glass and Soft tonal looks in Habit settings. Live on web staging at 922808a (run 52947405745). Rollback: restage claude/project-thread-c9o0mq at 07ef295.

## 2026-12-28 · Staging sync stuck on pending

[Sync local failures](changes/2026-12-28-sync-local-failure.md) on claude/project-thread-c9o0mq (#278) builds on feature/feature-preferences-dec27. Sync now names the step when it fails before any request. The root cause was a device-side limit of about 6 MiB per sync bucket against the server's 8 MiB. Web staging runs 169f2fc. Confirm the owner's pending edits synced.

## 2026-12-27 · Feature preferences

[Settings → Features](changes/2026-12-27-feature-preferences.md) on feature/feature-preferences-dec27 builds on #275 at 089b3ef. Account-local switches control writing tools and navigation. Automatic capitalization is opt-in. TypeScript, ten test files and desktop and phone guest checks passed locally. Verify web staging before promotion.

## 2026-12-27 · Feeds reader text size fix

[Reader text size and typeface](changes/2026-12-27-feed-reader-text-size.md) on claude/project-thread-d2ipg0, stacked on #274. A+ and A− now change article text and Serif no longer renders Inter in sans themes. The same PR carries the [review fixes](changes/2026-12-27-feed-review-fixes.md): read on open, the reader staying open under Unread, long and structured articles, parallel refresh and reading and list polish, and minimal reader controls. On [web staging 397](../ENVIRONMENTS.md#feed-review-fixes--27-december-2026) at c3dacc2. Dashboard entries pending.

## 2026-12-26 · Native staging parity

[Native staging build record](changes/2026-12-26-native-staging-parity.md) on feature/native-staging-parity-dec26 brings the deployed web staging source to Android, Windows, macOS and iPad. The [published builds](../ENVIRONMENTS.md#native-staging-parity--26-december-2026) include the staging-only Feeds transport. Physical-device verification remains pending.

## 2026-12-26 · Feeds Phase 8

[Activity and listening](changes/2026-12-26-feed-activity.md) on feature/feed-activity-dec26 builds on e25ff4b (#270). PR #271 at a110f79 passed [web staging 396](../ENVIRONMENTS.md#feed-activity--26-december-2026). Validate physical devices and installed speech voices before expanding rollout. Keep widget placement local while deployment targets use different dashboard validators.

## 2026-12-26 · Feeds Phase 7

[AI reader](changes/2026-12-26-feed-ai.md) on feature/feed-ai-dec26 builds on e127c16 (#268). PR #269 at b53ab3f passed [web staging 395](../ENVIRONMENTS.md#feed-ai--26-december-2026). Preserve explicit submission and private newsletter isolation. Phase 8 covers dashboard widgets, reading analytics and listening.

## 2026-12-26 · Feeds Phase 6

[Additional sources and newsletter import](changes/2026-12-26-feed-sources.md) on feature/feed-sources-dec26 builds on f124824 (#266). Private imports remain local. PR #267 at 9655cbc is on [web staging 394](../ENVIRONMENTS.md#feed-sources--26-december-2026). Next is Phase 7. Preserve that privacy boundary in any AI work.

## 2026-12-26 · Feeds Phase 5

[Feed intelligence](changes/2026-12-26-feed-intelligence.md) on feature/feed-intelligence-dec26 builds on d5e989f (#264). In-app keyword alerts, synced link queue, smart rule options and grouped stories. [PR 265](https://github.com/renx777/remonook/pull/265) is on [staging 393](../ENVIRONMENTS.md#feed-intelligence--26-december-2026) at 87469bc50d29f14d0a917cdb2869fb5f2ffb4c8f. Release evidence on docs/feed-intelligence-staging-393. Next is Phase 6.

## 2026-12-26 · Feeds Phase 4

[Reader integrations](changes/2026-12-26-feed-learning.md) on feature/feed-learning-dec26 builds on c676105 (#262). Source-linked Pages, cards, pins and YouTube lessons reuse the existing workspace. [PR 263](https://github.com/renx777/remonook/pull/263) is on [staging 392](../ENVIRONMENTS.md#feed-learning--26-december-2026) at dbb197246a1cc1c3bc3e2da7adafa69755a46455. Release evidence on docs/feed-learning-staging-392. Next is Phase 5.

## 2026-12-26 · Feeds Phase 3

[Workspace sync and incremental refresh](changes/2026-12-26-feed-sync.md) on feature/feed-sync-dec26 stacks on f6319f1 (#260). [PR 261](https://github.com/renx777/remonook/pull/261) deployed on [staging 391](../ENVIRONMENTS.md#feed-sync--26-december-2026) at 27e37793167f16dbcaf62aeed972d29f998676cc. Signed-in Feeds passed. Release record and extra retry coverage on docs/feed-sync-staging-391. Existing installs seed once when opening Feeds.

## 2026-12-26 · Feeds Phase 2 follow-up

[Subscription management](changes/2026-12-26-feed-management.md) on feature/feed-management-dec26 passed [staging 390](../ENVIRONMENTS.md#subscription-management--26-december-2026) at 1919ca5 (PR 259). Next is original Phase 3 cross-device sync, incremental refresh and reliability checks. Keep local downloads separate.

## 2026-12-26 · Feeds roadmap correction

Use the [original eight phases](ROADMAP.md#feeds--owner-roadmap-restored-26-december-2026). Phase 2 gaps are tracked above. Local offline reading belongs to Phase 3, linked notes to Phase 4 and smart feeds to Phase 5. [Reconciliation](changes/2026-12-26-feed-roadmap.md).

## 2026-12-26 · Offline Feeds

[Phase 4](changes/2026-12-26-feed-offline.md) on feature/feed-offline-dec26 passed [staging 389](../ENVIRONMENTS.md#offline-feeds--26-december-2026) at 89a3219 (PR 256). Downloaded text stays in local workspace metadata. Preserve the separation from synced bookmarks and the expiring subscription cache.

## 2026-12-26 · Feed notes

[Phase 3](changes/2026-12-26-feed-notes.md) on feature/feed-notes-dec26 passed [staging 388](../ENVIRONMENTS.md#feed-notes--26-december-2026) at dbad548 (PR 254). Capture uses the existing bookmark and linked bullet model. Keep exact passage matches separate from snapshot anchors.

## 2026-12-26 · Feeds organization

[Phase 2](changes/2026-12-26-feed-organization.md) on feature/feed-organize-dec26 passed [staging 387](../ENVIRONMENTS.md#feed-organization--26-december-2026) at d671c1f (PR 252) on top of b2ed9e6 with Kanban and Feed reader intact. Group records remain local. Verify the staging marker before deploying again.

## 2026-12-25 · Staging integration (Feed reader + Kanban)

`integration/kanban-staging-dec25` merges `feature/kanban-board` (`fececc9`) into live staging `feature/feed-reader-dec24` (`f2f7929`). Both the RSS/Atom feed reader and the Kanban board view for `#views` collections are included. Verify the live staging marker after deploy.

## 2026-12-24 · Feed reader

[Phase 1](changes/2026-12-24-feed-reader.md) on feature/feed-reader-dec24 follows the staging 384 ledger. Keep local subscription data separate from synced Bookmarks. Verify the staging marker before further deploys.

## 2026-12-24 · Feeds
[Feeds](changes/2026-12-24-feeds.md) on `feature/feeds-dec24` builds on daily reading staging 1c81b4d. Local subscription cache and OPML, ordinary Bookmarks for durable saves. [PR 248](https://github.com/renx777/remonook/pull/248) passed staging 383 at 0ab226c and 384 at f607ae1. See [operating notes](../FEEDS.md).

## 2026-12-23 · Kanban board view
[Kanban board for `#views` collections](changes/2026-12-23-kanban-board.md) on `feature/kanban-board` (from `feature/daily-read-one-page` `1c81b4d`) unlocks `'board'` in `BULLET_VIEWS` and upgrades `Board` with smart `Status` detection, workflow column ordering, starter `To do · In progress · Done` setup, inline `+ Add card`, column rename, status dots, drag-and-drop, accessible `Move to`, and Trash with Undo. Dashboard mirror is Pending.

## 2026-12-22 · Daily reading one-page mode
[One page a day & PDF front-matter skipping](changes/2026-12-22-daily-read-one-page.md) on `feature/daily-read-one-page` (from `integration/pinboard-staging-dec22` `76f6f94`) extends the existing `Daily reading` widget with optional one-page-per-day pacing, automatic PDF outline/text front-matter skipping with inline override, and locked single-page `BookReader` mode preserving all formatting, highlighting, text colour, notes, zoom and screenshot tools. Dashboard mirror is Pending.

## 2026-12-22 · Pinboard polish
[Review fixes and UX polish](changes/2026-12-22-pinboard-polish.md) on `fix/pinboard-polish` (merged with `feature/tabs-polish-dec22` `a6e092e` on `integration/pinboard-staging-dec22`) fixes body-bullet `#tag` chips/filtering, drawing dialog layering and theme matching, disabled bulk colour trigger, popover viewport padding, dark-theme toast styling/icons, sticky tools bar, Archive count badge, search `Escape`, mobile card toolbar wrapping, and singular Trash aria-label. Dashboard mirror is Pending.

## 2026-12-22 · Horizontal tabs
[Tab polish](changes/2026-12-22-tabs-polish.md) on `feature/tabs-polish-dec22` follows the landing page staging branch. Includes the tab portion of #242. Reconcile shared emoji helpers when integrating #242.

## 2026-12-22 · 2027 landing page
[Landing redesign](changes/2026-12-22-landing-2027.md) on claude/project-thread-0lg9cb from staging's `integration/tabs-staging-dec21`: dark aurora homepage, tilting interactive preview, feature bento, reduced-motion safe. Tests passed. Web staging only; roll back by redeploying `integration/tabs-staging-dec21`.

## 2026-12-21 · Tabs on web staging
[Integration](changes/2026-12-21-tabs-staging.md) `integration/tabs-staging-dec21` = staging's PR 240 branch plus tabs PR 241. Web staging only. Roll back by redeploying `integration/pages-theme-fonts-widgets` at d942e4b. Updated the same day with the tabs refinements.

## 2026-12-21 · Tabs refinements
[Tabs refinements](changes/2026-12-21-tabs-refinements.md) on claude/project-thread-znywlo: reopen in place, Duplicate, Close tabs to the right, keyboard menu, finder and reorder, drop line, overflow fades. Tests passed. Same review as slice 1. No deployment.

## 2026-12-21 · Horizontal tabs
[Tabs slice 1](changes/2026-12-21-horizontal-tabs.md) on claude/project-thread-znywlo from c498a59: tabs across the top of Notes, device-local, with pins, keys, Undo, reopen and Find a tab. Build and tests passed. Needs independent review; pins sync and Trash state are follow-ups. No deployment.

## 2026-12-21 · Dashboard Phase 5 widgets
[Countdowns, Inbox triage, Live query, Mini calendar](changes/2026-12-21-dashboard-phase5-widgets.md) on `feature/pkm-fonts-themes` adds four backward-compatible `agenda` variant widgets reusing Calendar, Inbox, `#query` search, and monthly activity data. Combined with `feature/pages-theme-polish` on `integration/pages-theme-fonts-widgets`. Dashboard mirror is Pending.

## 2026-12-21 · PKM fonts and themes
[Expanded fonts and themes](changes/2026-12-21-pkm-fonts-themes.md) on `feature/pkm-fonts-themes` from `c498a59` adds eight bundled OFL reading fonts (including Carlito) grouped in Appearance and six themes (Sepia Paper, Solarized Light, Frost, Solarized Dark, Tokyo Night, Ink Black OLED). Combined with `feature/pages-theme-polish` on `integration/pages-theme-fonts-widgets`. Dashboard mirror is Pending (no test-account connector here).

## 2026-12-20 · Pages and theme polish
[Review and decisions](changes/2026-12-20-pages-theme-polish.md) on feature/pages-theme-polish removes outline media indicators. Pending web deployment evidence and dashboard check.

## 2026-12-20 · Pages and phone navigation
[Directory and swipe review](changes/2026-12-20-pages-navigation.md) on feature/pages-navigation-dec20. Web staging only. Web staging 370 and the dashboard entry verified. PR 235 remains open.

## 2026-12-20 · Consolidated staging
[Web and native staging](changes/2026-12-20-staging-local-sync.md) combines staging 368 with local sync phases 1–4. [Published from main c498a59](../ENVIRONMENTS.md#consolidated-local-sync-staging--20-december-2026). All four native feeds and the web marker verified.

## 2026-12-19 · Web staging icons

[Icon audit and decisions](changes/2026-12-19-web-icons.md) on `feature/staging-icon-review` includes the Covers change from PR 231. Review against the deployed branch. Physical device review remains open.

## 2026-12-20 · Local Wi-Fi resilience
[Phase 4](changes/2026-12-20-local-sync-resilience.md) on feature/local-sync-resilience includes phases 1–3. Automated and isolated native checks passed. Validate native upgrades, sleep and network changes before release. Rollback must preserve vault support. No deployment.

## 2026-12-20 · Local Wi-Fi status
[Phase 3](changes/2026-12-20-local-sync-status.md) on feature/local-sync-status includes phases 1 and 2. TypeScript, automated sync tests and simulated settings checks passed. Native validation and review remain open. No deployment.

## 2026-12-20 · Local Wi-Fi file transfers
[Phase 2](changes/2026-12-20-local-sync-files.md) on feature/local-sync-files includes Phase 1 at 428430f. Review both together. Physical tests and release remain pending.

## 2026-12-19 · Local Wi-Fi sync
[Phase 1 delivery recovery](changes/2026-12-19-local-sync-recovery.md) on feature/local-sync-recovery from 65df70a. Automated tests passed. Next check native devices and mixed versions. No deployment.

## 2026-12-14 · Bookmarks library

[Responsive library review](changes/2026-12-14-bookmarks-library.md) on `feature/bookmarks-library-dec14` from `e4e233f`. Guest checks passed. Review the folder picker and reader return on a signed-in touch device before release. Dashboard verified. No deployment.

## 2026-12-14 · Connected Projects Slice 2

- [Live Agent desk, read-only](changes/2026-12-14-connected-projects-slice2.md) on `claude/connected-projects-slice2`, stacked on Slice 1 (PR 226). Staging and local builds only. The panel replays the desk from this account's own notes; only a device-local desk choice is stored. Inbox and Recent lists wait for the harness export (F4).
- Needs independent review and a signed-in staging check. The dashboard mirror is Pending. Merge order: 225, 226, then this.

## 2026-12-14 · Connected Projects Slice 1

- [Read-only preview](changes/2026-12-14-connected-projects-slice1.md) on `claude/connected-projects-slice1`, stacked on PR 225. Staging and local builds only, with synthetic data and no writes. F2 (RN2 first) and F12 are now decided. The panel opens on the desk example. The new risk R15 (read_page escaping breaks RN2 JSON) also affects the connector-based desk workflow.
- The dashboard mirror is Pending. Merge PR 225 first.

## 2026-12-14 · Connected Projects Slice 0

- [Audit and design](../orchestration/README.md) and [change record](changes/2026-12-14-orchestration-slice0.md). Documentation and synthetic fixtures only. Independent review addressed. F2 (RN2 first) and F12 decided on 2026-12-14. [Slice 2 proposal](../orchestration/SLICE-2-SCOPE.md) for live RN2 targets staging (F13 answered). It still needs F5, F11 and the owner's go-ahead.
- Dashboard mirror and desk entry are Pending (the cloud connector can't read bullet text). Stabilization and PR 220 keep priority.

## 2026-12-14 · Stabilization

- [Covers delete on hover](changes/2026-12-16-covers-delete-hover.md) on `claude/project-thread-pjsgop` from `65df70a`. Covers hide the red Trash button until hover; touch shows it on tap. Staging only. Build and visual checks pending.
- [Review and recovery](changes/2026-12-14-stabilization.md) covers merged 219, rejected 220 candidate and independent tests. Production remains blocked.

## 2026-12-14 · Sync transaction safety

- [Atomic receipt rollback](changes/2026-12-14-atomic-receive.md) covers rejected responses on fix/atomic-sync-receive. Review independently of PR 220.

## 2026-12-14 · Notes scroll measurements

- [Measured row heights](changes/2026-12-14-notes-measurements.md) on perf/notes-render-dec14. Preserve resize coverage.

## 2026-12-13 · Integration status

- [2026-12-13-integration-readiness](changes/2026-12-13-integration-readiness.md) covers consolidated themes, PR evidence and the Pages concurrent-edit production blocker.
- Verify live state before continuing. The earlier Pages assignment has independent merge evidence but no worker acknowledgement.

## 2026-12-12 · Performance Phase 1

- [Benchmark baseline](changes/2026-12-12-performance-baseline.md) on `feature/performance-baseline` records the synthetic web baseline, advisory budgets and scroll profile. Check the live handoff and the specific source SHA before repeating measurements.

## 2026-12-13 · Dashboard and reading fonts

- [2026-12-13-reading-themes](changes/2026-12-13-reading-themes.md) covers the Dashboard surfaces and Appearance reading font preview on feature/reading-themes.

## 2026-12-12 · Pages and selection integration

- [2026-12-12-integration-pages](changes/2026-12-12-integration-pages.md) records the merge of PRs 212 and 213 at 3387b6e. The feature sections below describe the pre-merge state. See the [deployment ledger](../ENVIRONMENTS.md#pages-and-selection-formatting) for verification.
- PR 214 tracks the performance benchmark. Check its current review and handoff status before resuming work.

## 2026-12-12 · Pages Phase 3 (2026-12-12-pages-advanced)

- [Change record](changes/2026-12-12-pages-advanced.md) on feature/pages-advanced, built by opus/pages.
  - Adds callouts, alignment, indentation, movable blocks, a table bar and image layout. All stay readable Markdown.
  - Fixes the editor's sync after undo.
- **Outside the roster paths:** `src/page-blocks.ts`, `src/PageBlockTools.tsx`, and `package.json` (two already-locked
  Tiptap packages declared). For integration review.
- **Agent desk:** ACK, CLAIM and HANDOFF are pending because the connector here can't read the desk.
- Nothing is deployed. Device touch and screen reader checks are still open.

## 2026-12-12 · Selection format bar restored

- [2026-12-12-selection-formatbar](changes/2026-12-12-selection-formatbar.md) on fix/selection-formatbar.
  - Selecting or double-clicking text opens the formatting bubble again in Notes, Pinboard and outline views.
  - The top-bar **B** button that replaced it (from e541a63) is removed.
  - Phones keep the edit dock.
- It touches the shared src/main.tsx at the owner's request; integration owns the merge. Nothing is deployed.

## 2026-12-12 · Harness Phase 2

- [Change record](changes/2026-12-12-harness-adoption.md) · [Worker startup](../../harness/ADOPTION.md). The test Agent desk is canonical for this wave. Read current statuses before acting.
- [PR 210](https://github.com/renx777/remonook/pull/210) merged into main at 5620683. The staging marker matched and integration released Phase 2. Start opus/pages and sol/performance in parallel, on separate branches. The two assignments were delivered. Actual worker acknowledgement and first claims were pending at preparation.
- asta/integration coordinates shared files, review and staging. Phase 3 follows both real acknowledgements and claims. No automatic release or agent launch.

## 2026-12-12 · Consolidated web baseline

- [2026-12-12-web-consolidation](changes/2026-12-12-web-consolidation.md) combines PR 193 and PRs 196–207 on integration/web-consolidation. All 13 source heads are ancestors of df92e6b. Use the combined baseline instead of dispatching one of the older feature branches.
- [PR 208](https://github.com/renx777/remonook/pull/208) merged all 13 heads. Verified main 9af9ea7 on [web staging](DEPLOYMENTS.md). Base future work on freshly fetched origin/main. The dated snapshots below describe earlier states.
- Check signed-in Pages behavior and real devices separately. Production, native builds and backend changes remain out of scope.

## 2026-12-12 · Agent harness

- [2026-12-12-agent-harness](changes/2026-12-12-agent-harness.md) on feature/agent-harness builds on the project memory PR 206. Start at [harness/START.md](../../harness/START.md) and check RemoNook Development → Agent desk.
- Read live status before taking over. The last Pages staging comparison with PR 205 showed one deployment-record commit after the deployed SHA. Check again before merging.
- No product or release changes. Check PR status and coordinate adoption with the active staging branch.

## 2026-12-12 · Project memory

- Current change [2026-12-12-project-memory](changes/2026-12-12-project-memory.md) on docs/project-memory. Independent of feature branches. RemoNook Development is the confirmed test outline.
- Audited main at c0d83a5 (PR 195). [Latest verified staging](DEPLOYMENTS.md) was feature/pages-writing at adbcf62. The subsequent 1c9ea05 commit records deployment. The branch contains the ten PRs 196–205 in sequence. They were open at audit. Reconcile overlapping history before merging. A push to main can redeploy staging and drop unmerged features.
- Last product work was [Pages Phase 2](features/pages.md). All three guest suites passed. Physical device and signed-in coverage remain open. No subsequent Pages scope was confirmed in the available record.
- Next session should check approval and CI for the logging PR, compare live markers, resolve pending dashboard writes, then pick up the owner's requested workstream. Check [PR 193](https://github.com/renx777/remonook/pull/193) separately before promising Timeline or Tier interactions. Keep [parked work](BACKLOG.md) parked.
- No product deployment, data migration or native release for this documentation change.
