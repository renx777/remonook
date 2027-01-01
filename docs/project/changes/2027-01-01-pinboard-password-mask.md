# 2027-01-01-pinboard-password-mask

## Scope
Pinboard password masks, branch claude/project-thread-u49bhr, PR 284. Started from origin/main c498a59, then merged with feature/bullet-banners 5bbcb3c (PR 282, the branch live on staging) at the owner's request, so PR 284 now targets feature/bullet-banners. Web staging serves 07718ffd7ab8ee48be3c807d4da9841f6f578c24 ([staging run 53093171907](https://github.com/renx777/remonook/actions/runs/53093171907), passed). Rollback: restage feature/bullet-banners at 5bbcb3c.

## Cases
The owner asked for a mask on pinned notes that can be removed only after entering a password. A masked card must not show its title, text, image, tags or reminder on the Pinboard, the Dashboard pins widget or the sidebar shortcut. Search must not reveal it. The password must work on every device. A forgotten password must not lose notes. Two devices setting a password at once must not produce a password that matches neither.

## Decision
One Pinboard password per account, stored in `web.pinboard.lock` as a single `pbkdf2-sha256:iterations:salt:hash` string (310,000 iterations, 16-byte random salt) so sync replaces it whole. The `masked` flag joins colour and archive in `web.pinboard.cards[id]`, and copies keep it. Unlocks live in memory only and end on Lock again, leaving Pinboard or the app going to the background. Five wrong tries wait 30 seconds on that page. Forgot password removes the lock and all masks, and never touches note text, but only after the person signs in to the same RemoNook account again (Firebase `reauthenticateWithPopup` for Google, `reauthenticateWithCredential` for the account password or the native Google token). A guest or signed-out device cannot reset; the notes stay in the outline.

This is a privacy screen, not encryption. The note stays readable in the outline, in app search, in backups, through MCP and in sync. End-to-end encryption would break search, CRDT merging, MCP and previews, and would turn a forgotten password into lost notes; it needs an owner decision and an ADR-level design. Rollback: revert the branch; stored `masked` flags and the lock are ignored by older builds.

## Verification
`npx tsc --noEmit` passed. `npm test`: 1,129 of 1,135 passed; the 6 failures needed `dist`, and all passed after `npm run build`. New tests/pin-mask.test.mjs (hash, masking rules, forgot password, two-device merge and snapshot validation) and a UI test in tests/pinboard-ui.test.mjs passed. `scripts/e2e-pin-mask.mjs` passed on a local build at 1440 px light and 390 px phone dark: set password with mismatch, hidden text, title, search and sidebar, wrong and right password, Lock again, reload, guest cannot reset, Remove mask. tests/email-auth-service.test.mjs covers the account re-sign-in. Real Google and email re-sign-in need a check on staging. Existing `scripts/e2e-pinboard.mjs` still passed. After the merge with feature/bullet-banners, `npm test` passed all 1,228 tests and both Pinboard browser checks passed locally. On web staging, the staging workflow's checks passed, and `PINBOARD_URL=https://staging.remonook.com node scripts/e2e-pin-mask.mjs` passed as a guest. Not tested: native apps, and a real Google or email re-sign-in with a signed-in account.

## Follow-up
Owner review. Decide whether masked notes should also be hidden in the notes outline and app search, or whether real encryption is wanted. The owner should try Forgot password with a signed-in account on staging.

## Dashboard
Pending: not mirrored to RemoNook Development from this cloud session because the confirmed test account was not verified here. Next agent with the test account should add this ID under Change log.
