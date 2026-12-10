# Workdays in Calendar

Workdays is an optional, personal work planner. Enable it in Calendar settings (beside Today) or in Daily trackers. Disabling it preserves records. This preview is local/staging only; production stays unchanged.

## Daily use and workspace

The Calendar day heading carries a Home · Office · Leave switch. Past/today selections record actuals; future selections create plans (the switch dot is hollow for a plan). Leave supports custom types, full days and morning/afternoon leave, with Home/Office for the other half. The month grid shows a short line under each date: solid for recorded, outlined for planned, split for half days. Notes remain ordinary inline bullets, independent of Workdays.

The Calendar rail's **This month** card shows this month's office share against the office percentage target, a stacked Office/Home/Leave bar and the counts. Select it to open **Calendar → Stats**, where the Workdays card is first; its **Plan, leave and holidays** button opens **Workdays** at Plan (Overview, Leave and Holidays are still there). See [CALENDAR.md](CALENDAR.md).

Overview on desktop is a year at a glance: one row per month, one square per day (filled = recorded, outlined = planned, grey = weekend or holiday, dashed = not planned yet). Each row ends with its split and office share, then quarter summaries, targets (periods met this year), leave left and a to-do list (plans to confirm, missing records, unplanned days in the next two weeks). **Show as table** gives the same numbers as text. On phones Overview is a month calendar with the monthly split, the selected day's switch, quarter and year so far, leave left and plans to confirm.

Office share = office days ÷ (recorded + planned + unrecorded past workdays). Leave is left out when the schedule excludes it, and unplanned future days don't count until planned. Met/below compares that share with the first Office percentage target; the Targets list uses the exact target rules. Colours are Office blue, Home aqua and Leave orange, validated for colour-blind safety in light and dark themes; every colour is also labelled in text. Plan supports multi-date actions and a weekly routine preview over up to a year. Existing plans are skipped unless individually selected for replacement; actuals, holidays and nonworking days are kept. A routine creates explicit plans, not an invisible background recurrence.

Plans never mature into actuals automatically. Confirm one or multiple past/today plans; existing actual halves are preserved. Clear actual, Clear plan and Remove holiday are separate actions. Holidays coexist with work records. Recorded work on holidays/nonworking days remains visible as an exception and does not inflate scheduled-work targets or spend leave.

## Leave and targets

Leave types have stable IDs, editable names/colours and archival. Default legacy Sick, Casual, Planned and Annual categories stay distinct. Quotas and manual carry-over/adjustments are per leave year, in half-day increments. Blank quotas mean not tracked. Balances separate used leave from future reservations and show availability after plans. Exceeding a quota warns without preventing personal record keeping.

Leave-year changes are effective at the beginning of the cycle containing the schedule's effective date. Earlier cycles retain their previous start month/day; transition years end at the new boundary. No automatic accrual, expiration, approvals or carry-over calculations are included.

Targets independently specify Home/Office, minimum/maximum, days/percentage and week/month/quarter. Weeks start Monday; quarters start January/April/July/October. Work schedules are effective-dated and define working weekdays, employment start and whether leave is excluded. Holidays are always excluded. Half-day allocations contribute 0.5; percentage minimums round up to a half day and limits round down. New fixed goals are not silently capped to availability: impossible combinations show warnings. Actual/projection denominators are shown separately, because future planned leave can reduce projected availability. Missing past records are never inferred as Home. Maximum-goal status remains provisional until the period ends. Empty periods do not report a goal met.

Migrated targets retain whole-day rounding, effective dates and legacy proration. Changing a target creates an effective-dated replacement; explicitly selecting a current/past period requires confirmation. Removing a target is undoable and changes reporting only.

## Holiday import

Sources: quoted/delimited CSV, text/paste and PDF. Choose numeric date order for ambiguous dates; CSV allows date/name column selection. PDFs reuse PDF.js positional text extraction. Scans offer optional English OCR through Tesseract.js; originals remain on-device and only accepted dates/names sync.

All imports require an editable preview. Invalid/uncertain rows start unchecked. Users can fix dates/names, exclude unrelated headings, resolve duplicate dates and explicitly replace different holiday names. Attendance/plans are never erased by holiday import.

Limits: CSV/text 1 MB, PDF 10 MB, 1–10 selected PDF pages and 366 accepted holiday dates per import. OCR runs sequentially with progress/cancellation and bounded render resolution. It downloads same-origin, versioned worker/WASM/English assets on first use, reuses one worker and cleans up after completion. Service-worker runtime caching supports later offline reuse; unavailable assets or extraction failures leave paste/manual review available. Scanned multi-column/low-quality documents may need corrections; there is no claim of automatic perfect extraction.

Imported PDFs are read row by row; a date with a year (01-Jan-2026, 2026-01-26, January 26, 2026) wins over a bare day and month, so a "#, Month, Date, Day, Occasion" table imports correctly and titles or addresses are skipped. Every holiday is listed under Workdays → Holidays, where it can be renamed, moved to another date, removed or added by hand.

Papa Parse (CSV), Tesseract.js/English model (OCR) are lazily loaded; existing PDF.js, Radix and app icons are reused. OCR assets are generated by `scripts/build-workdays-assets.mjs` during postinstall and excluded from shell precache.

## Storage, compatibility and rollout

`web.workdays.version: 2` stores stable-ID types/targets, effective-dated schedules and leave-year policies, per-year half-unit quotas/adjustments, holidays and per-date plan/actual AM/PM allocations. Version 1 is still accepted and migrated deterministically on the first Workdays write; merely browsing never persists a migration. Separate CRDT allocation values keep independent dates/halves mergeable without combining incompatible leave/location fields. The durable outbox, full backups and Undo remain intact. Android note-only export remains blocked to avoid silently losing Workdays metadata.

Clients send `X-Remo-Capabilities: workdays-v2`. The staging sync backend supports both versions and returns 426 to older clients before serving or accepting incompatible data on migrated accounts, including conditional and legacy reads. Pending local edits remain durable and resume after updating. An upgraded client with a frozen v1 batch automatically retries the same operation ID with validated Workdays context when requested. The backend recovers only dates/policies/quota fields explicitly touched by that batch; it never replaces the workspace or unrelated Workdays records. Conditional reads and legacy clears are covered by regression tests. The frontend pipeline gates publication on backend capability; `/health` reports `workdaysSchema: 2`. No D1 migration or production resource change is required.

Tests cover migration, half units, custom years/quotas, target boundaries/projections, routine conflicts, parsing, independent-half CRDT merges, backups and old-client gates. `qa/bookmarks/workdays.mjs` checks actual desktop/mobile flows and real OCR using synthetic PDF fixtures; see the QA README for setup. Physical Android/iOS keyboard and screen-reader checks remain separate.
