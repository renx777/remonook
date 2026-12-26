# 2026-12-26-feed-activity

## Scope
Feeds Phase 8 on feature/feed-activity-dec26 based on e25ff4b (#270). [Activity and listening](../../FEEDS.md#activity-and-listening). Web staging only.

## Cases
Add or remove Feed queue and Feed activity above a dashboard tab, open the queue and inspect daily read marks. Play public text in short passages using an installed voice. Change speed, pause, skip and stop on navigation.

## Decision
The server validates dashboard widget types. Keep placement per account, tab and browser to avoid incompatible synced payloads. Use retained public read marks and queue data. No new tracking, private newsletters, backend change, production or native rollout. Use only local speech voices. Pause via cancellation and remember the last reported word to tolerate mobile speech engines that cancel when paused.

## Verification
TypeScript and 58 focused Feeds and dashboard tests passed in separate Node processes. An initial shared-process test hit the concurrent-edit guard in the backup case with reused simulated storage. Desktop and phone emulation passed the activity suite with mocked voice selection, word boundaries, cancellation and stale callbacks. Both checked widget navigation and removal.

[Staging 396](../../ENVIRONMENTS.md#feed-activity--26-december-2026) passed all checks and six guest browser suites. Verified the marker for PR #271.

## Follow-up
Verify real speech, device voices and touch on physical devices. Roll back by restaging feature/feed-ai-dec26 at b53ab3f912ba3b1bfcaec878e59090c093442709.

## Dashboard
Verified RemoNook Development → Change log · 8684746a-3f8d-4bb0-a690-c54db8b0ded7.
