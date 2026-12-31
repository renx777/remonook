# Calendar

[Day, Month and Stats](../../CALENDAR.md), [planning](../../CALENDAR-PLANNING.md) and [Workdays](../../WORKDAYS.md) have separate concerns. Preserve a single task identity across the plan and timeline. Workdays includes the year heat map. The request for a simpler layout was design input.

[Week view](https://github.com/renx777/remonook/pull/191) is in main. [Visual scheduling and tier moves](https://github.com/renx777/remonook/pull/193) joined the combined web branch on 12 December. In Day → Timeline, click an empty quarter-hour to prefill a task or event.

Test day boundaries, a timed task, all-day reminders, overlapping slots and a DST transition. Check that the heat map, planned days and leave totals agree. See scripts/e2e-calendar-v3.mjs and scripts/e2e-calendar-planning.mjs.

[Shared tasks](../changes/2026-12-31-shared-tasks.md) use explicit pairing and independent task records. The Tasks launcher opens the shared list for signed-in cloud users. Reminder times are shared, private calendar data stays local to the account. The initial delivery path is in-app while online.
