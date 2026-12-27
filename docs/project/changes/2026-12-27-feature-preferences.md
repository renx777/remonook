# 2026-12-27-feature-preferences

## Scope
Settings and outline editing on feature/feature-preferences-dec27, stacked on #275 at 089b3ef56a46a20bfbec27fdd4536546915efdcb. Web staging only.

## Cases
- Use Settings → Features to choose slash commands, emoji and trait suggestions, backlinks, navigation shortcuts and sidebar sections. Notes and Settings stay reachable. Calendar also controls the Now bar. Hidden destinations still open via links.
- Turn on Automatic capitalization and type a lowercase letter into an empty bullet. The first letter is capitalized in the editor transaction. Existing content, paste, code, study answers and composing text keep their normal paths. Mobile keyboards may also apply their own capitalization.
- Reload and restore defaults. Existing tools start enabled where available and capitalization starts off. Reset leaves saved content untouched.

## Decision
Store preferences with accountLocalKey on this device. Re-read on workspace changes and storage events. Ignore malformed settings, report save failures and preserve environment availability gates. No sync schema or data migration. Rolling back ignores the key.

## Verification
TypeScript and ten focused test files passed. Local Chromium guest checks in scripts/e2e-feature-preferences.mjs passed on desktop and a touch-emulated phone, including navigation, persistence, slash suppression, uppercase É, multi-character input, reset and lowercase typing.

[Staging 398](../../ENVIRONMENTS.md#feature-preferences--27-december-2026) served PR 276 at 44c7d2e. Both guest layouts passed with the live build, along with keyboard settings search, Space to toggle and Calendar visibility in Jump to. Locally verified hiding all shortcuts, access to Notes and Settings and changes across tabs.

## Follow-up
Physical mobile keyboards and signed-in account switching still need hands-on testing.

## Dashboard
Verified RemoNook Development → Change log · a963a864-2b47-413d-8e6b-9d9287f8e892.
