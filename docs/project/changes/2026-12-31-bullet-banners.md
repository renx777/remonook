# 2026-12-31-bullet-banners

## Scope
Bullet presentation on feature/bullet-banners based on docs/shared-tasks-staging-405 at 05f1dd8, retaining shared tasks, Habits and tabs.

## Cases
Choose Turn into banner from Bullet actions or type /banner. Preview six gradients, eight colors, a custom color or a raster image, including animated GIFs up to 2 MB. Edit the text in place, zoom in or remove the banner without changing the note hierarchy. An oversized or unreadable upload leaves the existing banner intact.

## Decision
Store an optional banner value on the bullet, with bannerImage on its dedicated media row for uploads. Reuse attachment limits, original bytes, account checks, history and the sync path. Object URLs are released on change or unmount. No arbitrary CSS or remote URLs. The outline suppresses duplicate inline previews. Preserve extended columns in full backups. Older clients may show the attachment inline. No server change.

## Verification
Local desktop and phone-width Chromium guest checks covered picker fit, presets, contrast on pale solids, oversized file rejection, original GIF bytes after reload, zoom and removal. Verified slash entry, custom color and inline editing on desktop. Eight focused test files passed including full backup restore.

[Web staging 406](../../ENVIRONMENTS.md#bullet-banners--31-december-2026) verified at 5bbcb3c. CI and live guest tests passed on both viewport sizes.

## Follow-up
Physical mobile and cross-version checks remain. Roll back by restaging b53a63c, retaining attachment data.

## Dashboard
Verified RemoNook Development → Change log · b5b884a7-0ebc-4461-8bc3-e544a8e32149.
