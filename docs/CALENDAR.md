# Calendar: Day · Month · Stats

The Calendar has four views, switched at the top of the page: **Day**, **Week**, **Month** and **Stats**. **Today** returns to
today in any view. The design came from the reviewed mockups (★ Recommended canvas, December 2026). Time blocks and
reminder delivery are described in [CALENDAR-PLANNING.md](CALENDAR-PLANNING.md), and Workdays in
[WORKDAYS.md](WORKDAYS.md).

Phase 1 (views) changes no data. Phase 2 adds custom trackers in one new additive key, `web.trackers` (see
[Trackers](#trackers)). Phase 3 adds comparisons and a reminder per tracker (see
[Comparisons and reminders](#comparisons-and-reminders-phase-3)).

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

## Week

Seven days from your week start (Calendar settings), side by side, or as a list of days on phones. Each day shows:

- its workday band and any holiday;
- its reminders and tasks in time order: timed ones first with their time, then all-day reminders and anytime tasks;
- due-only tasks in the deadline colour.

The arrows step a week, and the title shows the range. Selecting a day's header opens it in Day. Week is a device
preference like the other views; nothing new is stored.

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

Trackers also appear as habits on the Habits screen ([HABITS.md](HABITS.md)), with notes on their days.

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
 definitions:{[id]:{id,label,type,order,createdAt,options?,unit?,step?,goal?:{per,comparison,value},days?,color?,view?,archived?,remind?:'HH:MM',reminderIds?}},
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

## Comparisons and reminders (phase 3)

**Compare with other trackers** is a folded section at the bottom of a tracker's panel, closed until you open it.

- **How days are grouped:** this tracker is compared on days grouped by each other tracker:
  - Yes/No trackers split days into Yes and No;
  - Choice trackers split their most common answer from the rest;
  - Number and Duration trackers split at their median;
  - Workdays splits full office days from full home days (records only, never plans).
- **What is compared:** the Yes share, the average amount, or the share of this tracker's most common answer.
- **When it appears:** a comparison shows only when each group has at least **10 days** with this tracker logged in
  the last **90 days**. Comparisons are listed largest difference first.
- **Wording:** every line is an observation ("Sleep: 8h 9m on days with Gym vs 6h 19m on days without Gym · 11 and
  11 days"). The note under them says they show what went together, not what caused what.
- **Code:** `compareTrackers` and `comparisonsFor` in `src/tracker-stats.mjs`. It all runs on the device.

**Remind me** (in the tracker editor) sets a check-in time. It becomes an ordinary Calendar reminder called
"Log {tracker}":

- daily, or one weekly reminder per counting weekday;
- it shows in the Day plan, Coming up and background reminders like any other.
- Logging a check-in ticks off that day's reminder.
- Editing the tracker replaces its reminders. Archiving removes them but keeps the time, so **Restore** brings them
  back. Clearing the time removes them.
- The reminder ids are kept on the definition (`remind`, `reminderIds`), so no stray reminders are left behind.

**Phones:** a check-in input opens under the whole check-in row, so it never runs off the screen edge.

## Theme and accent

Calendar and Stats follow the workspace theme and accent (**Settings → Appearance**):

- **Surfaces:** cards, Month cells, panels and pop-ups use the theme's `--panel`.
- **Accent:** Today, Open day, Save and Create, and the pressed Yes/No are filled with `--accent`. The selected view and
  period, today's day (Month, mini month, week strip, heatmaps, Workdays calendar) and selected editor pills use it
  too.
- **Meaning colours** come from the design tokens: reminders (`--reminder`), goals met (`--done`), and below target or
  not recorded (`--deadline`). The Workdays Office, Home and Leave colours keep their meaning in every theme.
- **Trackers:** a tracker with no colour follows the accent, and that is the default. Templates set none, and the
  editor's first swatch is "Accent (follows your theme)". The six fixed hues are optional. Heatmaps, bars, trend,
  ring and choice shades all derive from the tracker's hue.
- **Dark steps:** the app sets `data-mode="dark"` on `.app` for every dark theme, Classic Dark included. Tracker hues
  and the Workdays palette switch on it.
- **Filled days:** Month-calendar days at 60% strength or more use surface-coloured text; lighter ones keep the text
  colour.
- **Check:** `scripts/e2e-calendar-v3.mjs` switches to Classic Dark with Rose, then checks the Today colour, the card
  surface, the default tracker hue and the selected-view colour.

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
  - a Gym reminder in the Day plan, ticked off by a check-in;
  - phone check-in inputs staying on screen;
  - Stats views, saved across a reload;
  - the tracker panel and its Compare section, and archiving to Past trackers.
- Older Calendar e2e scripts still run.

## Platforms

- **Android and desktop:** both are Tauri shells around this same web app (see [ANDROID.md](ANDROID.md) and
  [DESKTOP.md](DESKTOP.md)), so each gets the Calendar views, trackers, reminders and comparisons with its next app
  build. No native code is needed.
- **Older installed builds:** they ignore `web.trackers` and keep showing the old Calendar until they update.
- **Legacy Android export:** blocked while trackers exist ("Trackers require a full web backup"), as for daily
  trackers.

## Follow-ups

- Remove `CalendarView`'s old layout without the rail (no screen uses it any more) and the styles only it used.
