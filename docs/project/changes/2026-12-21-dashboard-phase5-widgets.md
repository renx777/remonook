# 2026-12-21-dashboard-phase5-widgets

## Scope
Dashboard Phase 5 widgets (`Countdowns`, `Inbox triage`, `Live query`, `Mini calendar`) on `feature/pkm-fonts-themes` (stacked with the font/theme work from `origin/main` `c498a59`). Local changes only; no PR or deployment yet.

## Cases
RemoNook already stored countdown reminders (`countdown: true`), an Inbox capture queue (`inbox.mjs`), live `#query` search (`query-block.mjs` / `search.mjs`), and rich per-day signals (tasks, reminders, deadlines, habits, focus sessions, journal notes), but none of them had dedicated Dashboard widgets. Users had to leave Dashboard to empty Inbox, check countdown milestones, browse the month, or pin custom searches.

## Decision
- Added four backward-compatible `agenda` variant widgets (`settings.variant`: `'countdowns'`, `'inbox'`, `'query'`, `'month'`) in `src/dashboard.mjs`, with `widgetVariant()` resolving catalog icon and default size without changing `defaultDashboard()` or breaking older clients.
- **Countdowns** (`src/DashboardPhase5.tsx`, `src/dashboard-phase5.mjs`): radial SVG progress ring hero for the nearest upcoming countdown, overdue styling (`--deadline*`), milestone bar list, actionable completion toggle, inline `+ New` form with quick presets (`Exam +14d`, `Launch +30d`, `New Year`), synced directly via `saveCalendarEvent`.
- **Inbox triage**: unread count pill, focused triage card with `Task` / `Schedule` / `File` / `Open` actions reusing `processInbox()` and `inboxDestinations()`, inline quick dates (`Today`, `Tomorrow`, `Next week`), keyboard shortcuts (`j`/`k`/`t`/`s`/`f`/`o`) when focused inside the card, queue preview, and Inbox Zero state.
- **Live query**: supports multiple independent instances per tab, reuses `searchMatcher()` + `queryResults()`, strips optional `#query ` prefix, offers smart presets and existing workspace `#tags`, supports inline query editing + Customize (`query`, `queryLimit` 5–40), and live task checkboxes wired to `onTask`.
- **Mini calendar**: compact month grid honoring `weekStart` (Sunday/Monday), active-days count, multi-signal micro-dots (plan, due/countdown, active habits/focus, journal), interactive Day Glance summary bar, and direct links to Calendar Day and Journal.
- Updated `Work` starter tab (added `inbox`, `countdowns`) and `Weekly review` starter tab (added `month`, `query`).
- All styles live in `src/dashboard-phase5.css` (lazy-loaded with Dashboard) and use only design/theme tokens so all 15 themes work seamlessly.

## Verification
- `node scripts/prepare-tests.mjs && node --test tests/dashboard.test.mjs tests/dashboard-day.test.mjs tests/dashboard-knowledge.test.mjs tests/dashboard-review.test.mjs tests/dashboard-phase5.test.mjs tests/dashboard-app.test.mjs tests/appearance.test.mjs`: **27/27 passed** (updated `tests/dashboard-app.test.mjs` Add widget count from 16 to 20, `tests/dashboard-review.test.mjs` starter assertion to use `widgetVariant`, and `tests/dashboard-phase5.test.mjs` covering all four widgets and strict validation).
- `npm run build`: **passed** (`tsc --noEmit`, `vite build`, reader assets, offline shell `97b6f69fef2e`; lazy `Dashboard` chunk is `48.13 kB` gzip).
- Headless Google Chrome verification against local `dist/`: created real Inbox captures, a task, a habit check-in, 3 countdowns, and 2 independent `Live query` cards (`is:todo` and `#project`); verified toggling a task from `Live query` drops the `is:todo` count from `1` to `0`, all 5 widgets persist across reload, zero page errors, and zero horizontal overflow at `390×844`.
- Visually inspected rendered screenshots across the Add widget library, Daybook (light), Tokyo Night + Carlito (dark), Inbox inline Schedule panel, and phone layout. After the first capture, fixed checkbox sizing (`19×19px`), button left-alignment, filled primary CTAs inside inline panels, and bumped Mini calendar default height from `8` to `9` so the full Day Glance panel displays without clipping.
- `node scripts/check-project-log.mjs origin/main`: run before handoff.
- Untested: physical Android/iOS/desktop native shells, staging deployment, and signed-in cloud sync.

## Follow-up
- Verify touch ergonomics on physical Android/iOS devices and consider a dedicated PR split if fonts/themes should ship separately.
- Optional future widgets from review: FSRS Review Forecast, Read Later (Bookmarks), YouTube Courses, standalone Trackers, and single Pinned Note.

## Dashboard
Pending — no authenticated test-account connector is available in this environment. Mirror under **RemoNook Development → Change log** at the next authorized session.
