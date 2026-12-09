# Calendar: Day · Month · Stats

The Calendar has three views, switched at the top of the page: **Day**, **Month** and **Stats**. **Today** returns to
today in any view. The design came from the reviewed mockups (★ Recommended canvas, December 2026). Time blocks and
reminder delivery are described in [CALENDAR-PLANNING.md](CALENDAR-PLANNING.md), and Workdays in
[WORKDAYS.md](WORKDAYS.md).

This is phase 1. It changes no data: everything here reads the existing tasks, reminders, journal notes, Workdays and
daily trackers.

## Calendar settings

The settings button (beside Today) holds:

- **Weeks start on** Monday (default) or Sunday. It is used by every grid: the Month view, the rail's mini month, the
  phone week strip and Stats week periods.
- the **Workdays** switch, which is the same setting as in Daily trackers;
- **Manage daily trackers…**

The week start and the last view are remembered on this device for each account (`calendar-week-start` and
`calendar-view` in local storage). Neither is synced. If storage is blocked, they last until the page is reloaded.

## Day

- **Header:** the date, previous and next day, and the Home · Office · Leave switch when Workdays is on.
- **Check-in row:** one chip per enabled daily tracker, showing that day's answer or "add". Selecting a chip opens
  its options, and choosing one closes them. **Edit** (or **+ Add a tracker**) opens the tracker settings.
- **Plan:** one list for the day.
  - Reminders are listed with tasks, with a complete toggle and an edit button, and **+ Reminder** adds one.
  - In Timeline mode, timed reminders sit on the timeline and only all-day reminders are listed above it, so nothing
    appears twice.
- **Notes:** the day's journal bullets.
- **Rail:**
  - the mini month;
  - **This month** (office share and target, counts, leave left and the most common answer for each tracker), which
    opens Stats;
  - **Coming up** (upcoming reminders and countdowns, **All reminders**, add reminder).
- **Phones:** the page stacks in one fixed order: bar, date, week strip, check-in, plan, notes. The rail opens with the
  panel button beside the day arrows.

## Month

A roomy grid. Each day shows:

- its date;
- a workday band (solid = recorded, outlined = planned, split for half days);
- a holiday name;
- task and reminder counts;
- a mark when the day has notes.

Selecting a day opens its panel beside the grid (below it on phones). The panel lists reminders, tasks and up to three
notes, with **Open day**. Double-clicking a day opens it directly.

## Stats

- **Period:** Week · Month · Quarter · Year, with arrows. The choice is remembered on this device.
- **Summary line:** for example "Logged 8 of 9 days · 67% office · Mood mostly Good".
- **Workdays card (always first):**
  - office share against the target, and the target status;
  - counts and leave left;
  - plans to confirm and days not recorded;
  - a day heatmap, with one row per month for Quarter and Year.
  - **Plan, leave and holidays** opens the Workdays dialog at Plan. Stats replaces the dialog's overview as the place
    to read the numbers.
- **One card per enabled daily tracker:**
  - a breakdown bar, answer counts and days not logged;
  - for the most common answer, the change against the previous period (shown only with at least 5 logged days in
    both periods);
  - a day heatmap. Selecting a day opens it.
- **Past trackers:** turned-off trackers that have history, folded away.

**Rules:**

- Days you didn't log are gaps. They are never counted as an answer.
- Plans never count as records.
- Stats are worked out on the device (`src/tracker-stats.mjs`). Nothing is sent anywhere.

## Code

| Piece | File |
| --- | --- |
| View switch, settings, This month card, Month view | `src/CalendarModes.tsx` |
| Stats view (lazy-loaded) | `src/CalendarStats.tsx` |
| Period and tracker maths | `src/tracker-stats.mjs` (tests: `tests/tracker-stats.test.mjs`) |
| Device preferences | `src/calendar-prefs.ts` |
| Styles | `src/calendar-v3.css` |
| Check-in chips | `src/CalendarTrackers.tsx` |
| Reminders in the Day plan | `src/CalendarTasks.tsx` |

**Checks:**

- `scripts/e2e-calendar-v3.mjs` runs on guest data, on desktop (light) and phone (dark), locally and on staging. It
  covers views, Today, settings, week start, a check-in chip, a reminder listed once, the Month day panel, Stats cards
  and the Workdays dialog.
- Older Calendar e2e scripts still run.

## Next phases

- **Phase 2:** custom trackers (Yes/No, Choice, Number, Duration) with goals, templates and a view per tracker. They
  will live in a new additive key, `web.trackers`, because `web.dailyTrackers` validation is strict and older native
  clients validate the whole workspace. Existing Choice trackers stay where they are and are read through an adapter.
- **Phase 3:** optional tracker comparisons, a reminder per tracker, and native follow-up notes.
