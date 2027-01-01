# 2026-12-21-tabs-staging

## Scope
Web staging integration `integration/tabs-staging-dec21`: the branch staging served (`integration/pages-theme-fonts-widgets`
at `d942e4b`, PR 240) plus horizontal tabs from PR 241 at `1c538ec`. Web staging only; no main merge, backend or
production change.

## Cases
The owner asked to combine the tabs work with the code on staging so tabs can be tried there with the Pages, theme,
font and Dashboard widget work.

## Decision
Merged PR 241 into a new branch from the staging head. The only conflict was HANDOVER.md (both entries kept). Rollback:
re-run the staging workflow on `integration/pages-theme-fonts-widgets` at `d942e4b`.

## Verification
`npm run build` and `npm test` (1,152 of 1,152) passed on the merge. [Staging run 50868172709](https://github.com/renx777/remonook/actions/runs/50868172709)
passed; the live marker served `integration/tabs-staging-dec21` at `45e602522ba7e1fe7a1dea84119ac818d14d0304`. Guest
Chromium on staging at 1280 px (light, dark) and 390 px: tabs open, switch, pin and close with Undo; no page errors or
overflow; the strip is hidden on the phone.

## Follow-up
Merge order stays: PR 240's stack, then PR 241. Physical devices and signed-in tabs on staging are unchecked.

## Dashboard
Pending: the confirmed test account was not verified from this session. Mirror this summary with the same ID once it is.

## Update: tabs refinements
Same day, `claude/project-thread-znywlo` at `3ae00a0` (tabs refinements) merged into this branch and redeployed with the
same workflow. Rollback unchanged. Staging run 50884349326 passed; live marker shows `95461b5`. Guest checks at 1280 px light and dark with 10 tabs, the tab menu and Find a tab: no page errors.
