# Calendar: Day · Month · Stats

The Calendar has three views, switched at the top of the page: **Day**, **Month** and **Stats**. **Today** returns to
today in any view. The design came from the reviewed mockups (★ Recommended canvas, December 2026). Time blocks and
reminder delivery are described in [CALENDAR-PLANNING.md](CALENDAR-PLANNING.md), and Workdays in
[WORKDAYS.md](WORKDAYS.md).

Phase 1 (views) changes no data. Phase 2 adds custom trackers in one new additive key, `web.trackers` (see
[Trackers](#trackers)).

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

## Trackers

**Kinds:** Yes / No, Choice, Number (with a unit and step) and Duration (minutes). Each can have an optional goal:

- per day, week or month, "at least" or "at most" an amount. Yes/No goals count Yes days.
- which weekdays count (for example Gym on weekdays only);
- a colour (one hue per tracker; the name always sits beside it);
- a Stats view.

**Templates:** Gym (3× a week), Sleep (7h a day), Reading (20 min a day), Water (8 glasses a day), Meditation
(10 min a day), Medication (every day) and Mood (Great · Okay · Low).

**Creating and changing trackers:**

- **New tracker** (in Manage trackers, the Stats add card or the **+** beside the check-in row) opens a two-step sheet:
  a template or start from scratch, then the details.
- **Edit** changes everything but the type, which is fixed once created. Choice options keep their keys by position:
  answered options can be renamed, not removed.
- **Archive** hides a tracker from the check-in row and keeps its history under **Past trackers**. **Restore** brings
  it back. Trackers are never deleted.

**Checking in (Day):** each chip opens the input for its type:

- Yes / No / Clear;
- the choice options;
- a − / + stepper for numbers;
- hours and minutes with +15m / +30m / +1h for durations.

The chip shows the value, with the daily goal when there is one ("Water 3/8", "Sleep 7h 30m", "Gym ✓").

**This month card:** shows goal progress for the goal period in progress ("Gym 1/3 this week").

**Stats:**

- **Cards:** each tracker has a card in its chosen view, picked from the card's **View** menu and saved with the
  workspace. Only views that suit the type are offered:

  | Type | Views (default first) |
  | --- | --- |
  | Choice | Breakdown, Heatmap, Month calendar |
  | Yes / No | Heatmap, Month calendar, Streak, Goal ring (with a goal), Bars |
  | Number, Duration | Bars, Trend, Heatmap, Goal ring and Streak (with a goal) |

- **Bars** follow the period: days for a week or month, weeks for a quarter, months for a year. The goal shows as a
  dashed line when its period matches.
- **Trend** shows each logged day and a 7-day average of logged days.
- **Streak** counts goal periods met in a row. Without a goal, it counts days logged with Yes or an amount. The period
  in progress never breaks a run, and weekdays that don't count are skipped.
- Selecting a tracker's name opens its panel: every suitable view, totals, Edit and Archive.

### Data (`web.trackers`)

```
{version:1,
 definitions:{[id]:{id,label,type,order,createdAt,options?,unit?,step?,goal?:{per,comparison,value},days?,color?,view?,archived?}},
 entries:{[YYYY-MM-DD]:{[id]: true|false | optionKey | number | minutes | null}},
 views:{[dailyTrackerId]: view}}
```

**Why a new key:** older native clients validate `web.dailyTrackers` strictly (option keys only, up to 20) and validate
the whole workspace on load, so Number and Duration values cannot go there. Existing daily trackers stay in
`web.dailyTrackers`, untouched. They appear in the same list through `allTrackers()`, and only their Stats view choice
is stored here, in `views`.

**Validation** (`validateTrackers` in `src/trackers.mjs`):

- **Where it runs:** wherever the workspace is validated (`data-store.ts`) and in the sync repair check
  (`sync-validate.mjs`).
- **Limits:** up to 40 trackers, names up to 40 characters, units up to 12.
- **Values:** numbers 0–1,000,000, durations whole minutes 0–1440, choices one of the tracker's option keys.
- **Merge safety:** an entry for an unknown tracker id is ignored, not an error.

**Sync:** v3 syncs each entry as its own leaf, so two devices logging different days or trackers merge cleanly. No
server change was needed: the server's root checks don't inspect tracker keys.

**Backups and export:** full web backups keep `web.trackers`. Legacy Android export is blocked with "Trackers require a
full web backup".

## Code

| Piece | File |
| --- | --- |
| View switch, settings, This month card, Month view | `src/CalendarModes.tsx` |
| Stats view (lazy-loaded) | `src/CalendarStats.tsx` |
| Period and tracker maths | `src/tracker-stats.mjs` (tests: `tests/tracker-stats.test.mjs`) |
| Device preferences | `src/calendar-prefs.ts` |
| Styles | `src/calendar-v3.css` |
| Check-in chips | `src/CalendarTrackers.tsx` |
| Tracker data, validation, templates, adapter | `src/trackers.mjs` (tests: `tests/trackers.test.mjs`) |
| New / edit tracker sheet | `src/TrackerEditor.tsx` |
| Tracker views (heatmap, month, streak, ring, bars, trend, breakdown) | `src/TrackerViews.tsx` |
| Reminders in the Day plan | `src/CalendarTasks.tsx` |

**Checks:**

- `scripts/e2e-calendar-v3.mjs` runs on guest data, on desktop (light) and phone (dark), locally and on staging. It
  covers views, Today, settings, week start, a check-in chip, a reminder listed once, the Month day panel, Stats cards
  and the Workdays dialog.
- `scripts/e2e-trackers.mjs` (same setup) covers:
  - Gym, Water and Sleep from templates;
  - Yes/No, stepper and duration check-ins;
  - goal progress in the rail;
  - Stats views, saved across a reload;
  - the tracker panel, and archiving to Past trackers.
- Older Calendar e2e scripts still run.

## Next phases

- **Native apps:** Android and desktop don't read `web.trackers` yet. Adding it there (with the same validation) is
  a Phase 3 follow-up.
- **Phase 3:** optional tracker comparisons, a reminder per tracker, and native follow-up notes.
