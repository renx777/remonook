# Production release candidate — 10 December 2026

The readiness review for the next production web release. Nothing here deploys anything. Every production release
needs the owner's explicit authorization (AGENTS.md); a production sync-server deploy needs its own, separate
authorization.

## Where things stand

| | Production | Candidate |
| --- | --- | --- |
| Web | `2026-12-02.8` at `c031302` (2 Dec, [run 46868381967](https://github.com/renx777/remonook/actions/runs/46868381967)) | `main` at the merge of this document. 80+ commits and 24 PRs, plus Codex's Pages and Tier list branch. |
| Sync server (`remo-sync`) | Older than 26 Nov: protocol 3, Workdays schema 2, books, bookmark reader, MCP. AI is off. | Unchanged unless separately authorized (see "Option B"). |
| Android, desktop and iPad apps | Production channel builds of older code | Unchanged. New builds come after the web release. |

## What users get (web)

- **Calendar:**
  - Day, Month and Stats views; a Today button; week start; one plan list including reminders; check-in chips;
    a This month card.
  - Custom trackers: Yes/No, Choice, Number and Duration, with goals, templates and seven views; comparisons; a
    reminder per tracker.
  - Workdays stats move into Stats.
- **Pinboard:** Keep-style tools, boards, folded checks, filters, multi-select, reminders and undo.
- **Pages (Codex):**
  - a full-page writing workspace; flashcards from selected passages that link back to their source;
  - formatting and zoom; Page typography.
- **Collections:** a Tier list view for ranked Traits; collections open in Grid.
- **Themes:**
  - Classic Light and Classic Dark themes, and workspace accents;
  - the whole app follows the chosen theme and accent;
  - new Appearance options: custom accent (kept readable), area colours, density, button style, title font,
    contrast.
- **Pictures:** crop; Sources and History as corner icons; Watched and Watchlist cover labels.
- **AI from your device:** Gemini with your own key; Kado opt-in. Both depend on AI availability; see below.
- **Faster sync reads:** gzipped pages, used only where the server supports them, otherwise plain JSON as today.

## Data compatibility (checked)

- **New stored data is additive:**
  - `web.trackers` (custom trackers);
  - new `preferences.appearance` keys (`accentCustom`, `areaColors`, `density`, `buttons`, `headings`, `contrast`);
  - Pages fields on notes;
  - Pinboard board metadata.
  - `web.dailyTrackers` is never written by the new code.
- **Older clients keep it:**
  - `data-store.ts` merges unknown `web` keys on load;
  - sync v3 stores and projects every `web` leaf generically;
  - bullet validation (`validate` in `domain.mjs`) accepts fields it doesn't know.
  - So a user with one updated device and one older device (cached web or a production native app) loses nothing.
- **The production sync server accepts it:**
  - its root checks don't inspect `trackers`, appearance or Pages fields;
  - the frontend only requires `syncProtocol: 3` and `workdaysSchema: 2`, which production reports.
- **Unit tests** cover `web.trackers` round-tripping between two devices and surviving backups. `web.dailyTrackers`
  stays byte-identical.

## What depends on the production sync server

Production's server is older than staging's (health compared on 10 Dec). With a **web-only** release, these stay
unavailable or limited in production, as they already are today:

| Feature | Needs server capability | In production today |
| --- | --- | --- |
| AI features: meeting notes, AI fill for Traits, Kado, image AI | `aiEnabled`, `aiImage` | AI is off (`aiEnabled: false`) |
| Web clipper (separate extension, staging build only) | `bookmarkCapture` | off |
| YouTube lesson details and playlists, IGDB lookups | `youtube`, `igdb` | missing |
| Background reminder push (notifications while closed) | `backgroundReminders` | missing; in-app reminders still work |
| Google Tasks | `googleTasksConfigured` | not configured |
| Attachment quota recovery, task planning server checks | `attachmentRecovery`, `taskPlanning` | missing; data still syncs (fields are accepted) |
| Gzipped full reads | server gzip | missing; plain JSON as today |

Calendar, trackers, Pinboard, Pages, Tier list, themes and Appearance are **client-only** and work fully.

## Options

**A. Web-only release (recommended now).**
- Run **Production frontend** (`production.yml`) with the full SHA of the candidate commit.
- Its gates:
  - the commit is on `main`;
  - a clean production build and all tests pass;
  - the artifact is verified;
  - the production sync health check passes;
  - **staging already ran this exact commit and passed the end-to-end sync check**;
  - an owner approval step;
  - a smoke test that remonook.com serves the new release label.
- **Rollback:** `wrangler rollback` of `remonook-production` to `2026-12-02.8`.

**B. Also update the production sync server (separate authorization, later).**
- This unlocks the server-dependent rows above and faster sync reads.
- **Before it:**
  - the `CLOUDFLARE_SYNC_PRODUCTION_API_TOKEN` secret and production Worker secrets for the features you want
    (YouTube key, AI keys, Google Tasks);
  - a review of which D1 schema files production lacks (CI auto-applies only `mcp-oauth.sql`);
  - a D1 Time Travel restore point.
- The CI job (`ci.yml` → `sync-production`) exists but has never run, so this needs its own readiness pass.

## Release-gate checks already done for `main`

- **CI build-and-test:** green on every merged PR. **Unit tests:** 1,025 passed at #185.
- **Staging runs on `main`:** green, including 24/24 sync checks with 7,948/7,948 notes kept, plus Calendar, trackers,
  Appearance, Pages, Tier list, YouTube, Pinboard, emoji, history and library checks.
- **Today's staging stabilisation (#187, #188):** the post-deploy readiness gate passed on its first attempt.
- **Watch item:** on 9 Dec, Codex's `feature/trait-tier-list` staging run reported 4 test-account notes moved to Trash
  during the sync check. Every run on `main` since the merge kept all notes. If it recurs, it needs investigating
  before release.

## After a web release

1. Smoke-check remonook.com by hand: open a guest workspace, the Calendar views, Appearance, Pages and a Tier list.
2. Watch the sync health and error reports for a day.
3. Then build the production-channel Android, desktop and iPad apps from the same commit
   (`android.yml`, `desktop.yml`, `ios.yml` with channel `production`).
4. Record the release in `docs/ENVIRONMENTS.md`.
