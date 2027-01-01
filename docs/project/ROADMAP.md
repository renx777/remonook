# Delivery map · 12 December 2026

The [web consolidation](changes/2026-12-12-web-consolidation.md) includes PR 193 and PRs 196–207, including project memory and the agent harness. Consult the live marker for deployment status.

| Workstream | Recorded milestones | Evidence and remaining checks |
| --- | --- | --- |
| Original PKM plan | 0 reliability, 1 Inbox, 2A Tasks, 2B scheduling and recurrence, 3 collections, 4 discovery, 5 history and portability, 6 weekly review and citations | [Implementation records and gates](../PKM-ROADMAP.md). Individual device gates vary. |
| [Dashboard](features/dashboard.md) | 1 layout, 2 planning, 3 connected widgets, 4 personalization | PRs 196–199 included in staging |
| [Quick actions](features/commands.md) | 1 registry, 2 menu layout, 3 Settings, 4 Help | PRs 200–203 included in staging |
| [Pages](features/pages.md) | 1 reliability, 2 writing | PRs 204–205 tested on web staging |
| [Calendar](features/calendar.md) and [tiers](features/collections.md) | Week view and ranked collections in main | Timeline creation and tier moves integrated from PR 193 |
| [Capture and search](../QUERY-BLOCKS.md) | Speak or paste, live queries, local graph and Email to Inbox | PRs 194–195 in main. Check service configuration before rollout. |

Use the [backlog](BACKLOG.md) to distinguish verification work from proposals. A phase number has meaning only inside its workstream.

## Parallel development

[Harness Phase 2](../../harness/ADOPTION.md) prepares Pages Phase 3 and performance baselines. The two workers can start together after adoption on main. Integration coordinates shared paths and verifies both owners before harness automation begins.

## Feeds · owner roadmap restored 26 December 2026

Use these numbers for planning. Earlier PR labels describe delivery order. [Staging 390](../ENVIRONMENTS.md#subscription-management--26-december-2026) includes work from multiple phases. See [Feeds](../FEEDS.md) for verified behavior and limits.

| Phase | Priority | Delivered on web staging | Remaining |
| --- | --- | --- | --- |
| 1 | Critical | Three panes, full article reader where supported, thumbnails, typography, reading progress and mobile UX | Physical device verification |
| 2 | High | Folders, [subscription management, opt-in favicons and folder-aware OPML](changes/2026-12-26-feed-management.md) | Physical device verification |
| 3 | Critical | [Workspace sync and incremental refresh](changes/2026-12-26-feed-sync.md), offline articles and cached excerpts | Physical device checks and long-running offline sessions |
| 4 | High | Highlights, linked notes, [Pages, flashcards, Pinboard and YouTube](changes/2026-12-26-feed-learning.md) | Physical touch and playback verification |
| 5 | High | [Smart rules, keyword alerts, reading queue and duplicate grouping](changes/2026-12-26-feed-intelligence.md) | Physical device checks |
| 6 | Medium | [JSON Feed, publication shortcuts and newsletter import](changes/2026-12-26-feed-sources.md) | Physical device checks. Automatic mail routing is outside this release |
| 7 | Medium | [AI summaries, comparisons, translations and personalized briefings](changes/2026-12-26-feed-ai.md) | Physical devices and real provider quality |
| 8 | Medium | [Dashboard widgets, reading analytics and listening](changes/2026-12-26-feed-activity.md) | Verify device voices and touch on physical devices |

Phase 3 signed-in browser reconnection passed on [staging 391](../ENVIRONMENTS.md#feed-sync--26-december-2026). Phase 8 passed [staging 396](../ENVIRONMENTS.md#feed-activity--26-december-2026) with simulated speech. Phase 7 passed [staging 395](../ENVIRONMENTS.md#feed-ai--26-december-2026) with mocked AI.
