# 2026-12-16-covers-delete-hover

## Scope
Covers in Movie, Anime, Game and other collection grids. Branch `claude/project-thread-pjsgop` from `origin/main` `65df70a`. Staging only; no production deploy.

## Cases
- The Trash button on a cover was always visible on touch screens and stayed visible after the cover had focus. Ren asked for it to be hidden until hover, and shown in red on hover.
- Touch screens have no hover. A tap on a cover reveals the button, so it stays reachable.
- List and table views keep their existing behaviour.

## Decision
`src/traits-block.css` only. Cover (`.poster-card`) trash buttons are hidden by default. They show on pointer hover and turn red (`#dc2626`) when hovered or keyboard-focused. On touch screens they show when the cover has focus (after a tap). The focus-within rule no longer applies to desktop, so the button does not stay visible after a click. No schema, data or sync change. Rollback: revert the commit.

## Verification
- Brace balance of the edited stylesheet checked by script.
- Not run yet: build, unit tests and visual checks in the browser. Staging check to follow.

## Follow-up
- Confirm on staging, desktop and phone, that the button is hidden by default, turns red on hover and shows on tap.

## Dashboard
Pending: no test dashboard entry was written in this session. Retry by running `node scripts/check-project-log.mjs origin/main` and mirroring this summary.
