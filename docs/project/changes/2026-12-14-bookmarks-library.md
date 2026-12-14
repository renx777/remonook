# 2026-12-14-bookmarks-library

## Scope

Review and redesign the [Bookmarks library](../../BOOKMARK-LIBRARY-DESIGN.md) for desktop and mobile. Branch `feature/bookmarks-library-dec14` from `e4e233fb9869bb02075b5ac2bab606f9a981c692`.

## Cases

- With an archived link, the two All totals disagreed. The folder picker labels its full scope separately. All counts active pages and the Archive view isolates saved history.
- At 390 px the folder strip took space and tabs clipped Favourites. A compact selector and on-demand folder tree bring the first source roughly 160 px higher.
- Opening a result reset the library query. Keep the view in memory across reader visits and add In progress using the existing device-local reading position.
- A large tag collection could push controls off screen. Bound the desktop popover and exercise the last tag in a short viewport.

## Decision

Keep list as default and offer a remembered grid. Reduce metadata on phones and keep read actions in the item menu. One extra tap to browse folders frees space for titles. No migration, sync or capture changes. Revert the UI and query changes to roll back. The layout preference can remain unused.

## Verification

TypeScript, bookmark tests and library outline tests passed. Guest Chromium covered list and grid, search and return, progress, tags, bulk archive and restore, mobile controls, reload and width checks at 1440, 768, 390 and 320 px. The social acceptance script passed with mocked providers.

## Follow-up

Review signed-in navigation, touch targets and on-device keyboard behavior. No deployment or physical device verification.

## Dashboard

Verified the matching change ID in RemoNook Development → Change log after appending the review and guest results.
