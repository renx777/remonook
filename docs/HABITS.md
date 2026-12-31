# Habits

Habits is a screen for building small daily routines. Every habit is a card with a dot grid of the last 30 weeks and a
one-tap check, in the spirit of contribution-graph habit apps. It is built on the Calendar trackers
([CALENDAR.md](CALENDAR.md#trackers)), so a habit and a tracker are the same thing: Calendar Day, Stats, the Dashboard
and Habits always show the same history.

## Where it appears

The Habits page is its own scroll area, like Dashboard and Calendar, so it scrolls and the phone navigation stays on
screen.

- **Habits** in the sidebar, phone **More** sheet and Jump to. Turn it off in **Settings → Features → Navigation → Habits**.
- **Habits** tab on the Dashboard, after your own tabs. Turn it off in **Settings → Features → Dashboard → Habits tab**.
  The tab is built in: it is not stored in the Dashboard's tab list and holds no widgets.

Both switches are device-local feature preferences, like the other Features switches.

## Cards

- **Week · Month · Year** above the cards picks what each card shows: this week as seven large days, this month as a
  small calendar, or the last 30 weeks as a dot grid. The choice is kept on this device. In Week and Month, tapping a
  day ticks a Yes/No habit for that day; other kinds open the habit page on it.
- A streak chip sits beside the check once a streak has started, and a progress bar under "N of M done today".

- Icon (an emoji, or the first letter of the name), name, and the "why it matters" line, or the goal and streak.
- **Check:** Yes/No habits tick with one tap and untick with another. Number habits show a ring with **+**: each tap adds
  one step, and the ring fills toward the daily goal. Duration and Choice habits open a small editor for today.
- **Grid:** one square per day, newest week on the right. Filled squares use the habit's hue; amounts are shaded against
  the daily goal. Hatched squares are days off from Workdays (see below). Days that don't count are faded.
- The header shows "N of M done today", counting habits whose day counts today.

## Looks

Habit settings → **Look** picks one of two styles. It is saved with the habits (`settings.look`), so it follows you to
other devices.

- **Quiet glass** (default): neutral cards with a hairline border, the habit colour only on done days and the check,
  a plain streak count, no progress bar. The header and Week · Month · Year switch sit in a frosted bar that floats over
  the list as it scrolls. Glass is for controls only, as Apple's Liquid Glass guidance asks. With Reduce transparency or
  Increase contrast the bar is solid.
- **Soft tonal**: borderless cards with a light wash of the habit colour, round day pills, a round check and softer
  panels on the habit page, in the style of Material 3.

Both use theme colours (`--panel`, `--soft`, `--line`, `--text`, the habit's `--trk`), so they work in every theme.
Design study: "A calmer look for Habits" (Claude Doc, 2026-12-31).

## Habit page

Opening a card shows a Week · Month · Year overview (the year grid has month labels), tiles for done days this week,
month and year (counted from when the habit started), the last year as a grid (each day selectable), the current and best streak, the goal or schedule,
progress in the current goal period, a month calendar, the selected day's editor and note, and a list of notes, newest
first. **Edit** opens the tracker editor, which now also has **Icon** (with suggestions) and **Why it matters**.

## Notes on a habit day

One note per habit per day, up to 500 characters: "What went well? What got in the way?". Stored in
`web.trackers.notes[date][trackerId]`. An empty note removes the entry. Notes merge per day and habit across devices.

## Days off keep streaks

**Habit settings → Leave and holidays keep streaks** (on by default, synced in `web.trackers.settings.freeDays`).
When Workdays is on, public holidays and full days of leave (recorded, or planned for future days) don't break a daily
streak. A day off that was logged as done still counts. Weekly and monthly goals are unchanged. Half days of leave
are not days off. Code: `freeDates` and the `free` argument of `streak` in `src/tracker-stats.mjs`.

## Dashboard habits

The Dashboard Habits widget keeps its simple checks (`web.dashboard.habits`). **Habit settings → Habits added on the
Dashboard** (synced in `web.trackers.settings.dashboardHabits`):

- **Ask me each time** (default): adding a habit in the widget asks whether it becomes a full habit (grid, notes,
  streaks) or stays a simple Dashboard check. **Move N Dashboard habits here now** moves the existing ones.
- **Move them here automatically:** existing Dashboard habits move at once, and new ones become habits directly.

Moving (`moveDashboardHabits` in `src/trackers.mjs`) creates one Yes/No tracker per habit with the fixed id
`dash-<habit id>`, copies every ticked day, and archives the habit on the Dashboard. Nothing is deleted: Restore in the
widget's Archived habits brings one back. Two devices moving the same habit end with one tracker.

## Data and compatibility

All new data lives in the existing additive key `web.trackers`: `icon` and `why` on definitions, and the new maps
`notes` and `settings`. Older clients ignore them; an older client that edits a habit drops its icon and reason.
No server change. Validation is in `validateTrackers`.

## Code and tests

| Part | File |
| --- | --- |
| Habits screen, cards, habit page, settings | `src/HabitsView.tsx`, `src/habits.css` |
| Notes, settings, moving Dashboard habits | `src/trackers.mjs` (tests: `tests/habits.test.mjs`) |
| Days off in streaks | `src/tracker-stats.mjs` |
| Dashboard tab and add-habit choice | `src/Dashboard.tsx` (test: `tests/dashboard-app.test.mjs`) |
| Browser check, desktop and phone | `scripts/e2e-habits.mjs` |

## Later

Quit habits, every N days and N times a week schedules, up to three reminders, categories and layouts, a habit widget
for Android and desktop, and a year in review. See the HabitKit report in the project thread.
