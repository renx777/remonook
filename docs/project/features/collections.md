# Collections and Tier lists

[Smart Collections](../../SMART-COLLECTIONS.md) show original bullets and Trait values. Media imports such as [movie lookup](../../MOVIE-SEARCH.md) should preserve user edits. Distinguish provider artwork from gameplay screenshots.

[Ranked Tier view](https://github.com/renx777/remonook/commit/e775fbc) is in main. The audited TierList still renders counts. [PR 193](https://github.com/renx777/remonook/pull/193) covers proposed visual moves and Timeline work. Treat the count removal, drag behavior and outline label cleanup as checks before closing that request.

Use S+, S, S− (ASCII minus in test data), A and B ranks. Check ordering, overflow scrolling, and whether moving an entry updates its Rank after reopening. Ensure filters leave the original data intact.
