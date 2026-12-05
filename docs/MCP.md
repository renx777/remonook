# Connected AI apps (MCP)

RemoNook exposes an MCP server so AI apps (Claude Code, Claude Desktop, Codex, any Streamable HTTP MCP client)
can read and write the signed-in user's cloud notes.

## How it works

- Endpoint: `POST <sync API>/mcp` (Streamable HTTP, JSON responses; GET/DELETE return 405).
  Staging: `https://remo-sync-staging.remo-978fb.workers.dev/mcp`.
- Auth: personal access tokens created in **Settings → AI apps**, sent as `Authorization: Bearer rnk_<id>_<secret>`.
  Only a SHA-256 of the secret is stored (`mcp_tokens`). Each token has scopes: `read`, `read+write`, or
  `read+write+delete`. Up to 10 tokens per user, 60 calls a minute per token. Disconnecting revokes at once.
- Writes use `commitServerChange` in `cloud/sync-v2.mjs`: the same `sharedSnapshot` validation, payload and size
  checks, compare-and-swap commit and `sync_journal` entry as a device batch. Devices receive AI edits through
  normal sync. Nothing is force-overwritten; a change that would not validate is refused and nothing is saved.
- Every edit quotes the bullet version it read (`<!-- id=… v=… -->` in read output). A changed bullet refuses the
  edit; the app must read again. `idempotency_key` makes retries safe (the operation id is derived from it).
- Deletes move whole branches to Trash (restorable), at most 200 bullets per call.
- `mcp_activity` records tool, summary and bullet ids for Settings → AI apps. It never stores note text.

## Tools

`search`, `list_pages`, `read_page`, `write_notes`, `write_mindmap`, `update_note`, `move_notes`, `delete_notes`,
`create_flashcards`, `create_mcqs`, `add_bookmark`, `recent_changes`, plus (November 2026):

| Tool | Scope | What it does |
|---|---|---|
| `set_traits` | write | Sets Traits (`Name: value`) on a bullet; `null` removes one. Creates the Traits block when needed. |
| `create_collection` | write | A `#views` collection with a layout (grid, list, table) and an optional recipe (book, movie, tv, album, anime, manga, game, podcast, project). Lookup recipes also get lookups in the app. |
| `add_collection_items` | write | Up to 100 items with titles and Traits. A Cover/Poster Trait with an image URL shows as the card cover. |
| `add_episode_list` | write | Season/Specials/Episodes/Tracks/Disc groups of checkboxes under a show, anime, podcast or album. Merges with what is there (keeps ticks) and keeps the Watched/Listened count. |
| `list_tags` | read | Tags in use with counts, pinned tags, and system tags with what each does. |
| `list_templates` / `apply_template` | read / write | The note templates (built-in and the owner's) and their variables; insert one under a parent. |
| `add_calendar_event` | write | A Calendar reminder (birthday, exam, bill, appointment, renewal, travel, target…), with repeat and notice days. |
| `add_image` | write | An image from the AI app (see below). |
| `clip` | write | Saves a web page, selection or link to the Inbox: a note with its source (and the quoted paragraphs for a selection); pages and links also become a deduplicated Bookmark. With `snapshot` (a reader copy, `schema: 1`, up to 2 MB) a page keeps a readable copy in the account's article storage. Used by the [web clipper](WEB-CLIPPER.md). |

Tools beyond a token's scope are not listed. Every write also recounts Watched/Listened for any episode
or track list it touched, as edits in the app do.
`write_mindmap` adds branches from a nested Markdown list under an existing bullet (`root_id`)
and sets its `mindmap` flag, or creates a new mindmap bullet from `title` (optionally under
`parent_id`); existing children are kept and nothing else changes.

Markdown (`src/ai-markdown.mjs`): nested lists, `[ ]`/`[x]` tasks, numbered lists, `#` headings (content nests under
them), `---` dividers, fenced code (language kept), ```` ```mermaid ```` diagrams, GFM tables (become `remo-table`),
`**bold**`, `*italic*`, `` `code` ``, `==highlight==`, `<u>underline</u>`, and `<mark data-style="STYLE">` for every
other stored style (colours, masks, rough annotations), so read → edit → write keeps all formatting.
Friendly forms are accepted too: `<mark color="green">` for highlights, `data-style="COLOR_red"` for text colour,
`ROUGH_CIRCLE_blue` (and `BOX`, `UNDERLINE`, `HIGHLIGHT`; colour name or `AUTO`), and `MASK`. Colour names come from
the app's palettes; hex also works, and stored hex is kept exactly. Emoji shortcodes such as `:rocket:`, `:party_popper:` or `:tada:`
become animated Google Noto emoji and are added to the workspace emoji library. Each device downloads the animation
through the app's catalog repair. Shortcodes inside code are left alone. Strikethrough is
refused with an explanation (RemoNook cannot store it).

## Connecting by signing in (OAuth 2.1)

claude.ai (web, desktop, mobile), ChatGPT and Gemini connect with just the URL `<sync API>/mcp`:
- **Gemini app** (gemini.google.com): Settings → Connected apps → Add a custom app. Google offers custom apps to some accounts only (reported in November 2026: US, 18+, personal accounts with activity saving on). Apps added on the web also work in the Gemini mobile app.
- **Gemini CLI:** `gemini mcp add --transport http remonook <sync API>/mcp`, then `/mcp auth remonook` in the CLI to sign in. It can use an access token instead (Settings → AI apps shows the command and the `~/.gemini/settings.json` form with `httpUrl` and an `Authorization` header). On the desktop app, `gemini mcp add remonook "<RemoNook>" --mcp` uses the local MCP server.
- Nothing about Gemini is special on the server: it registers itself like any public client.

- **Discovery:** `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`.
  An unauthenticated `/mcp` answers 401 with `resource_metadata`.
- **Registration:** dynamic client registration at `POST /oauth/register`, for public clients only, with https redirect URIs (http only for localhost).
- **Authorize:** `GET /oauth/authorize` requires PKCE S256 and checks the redirect URI exactly. It sends the owner to the
  app at `<app origin>/?connect=<request>#app`, where they sign in with Firebase and choose read, read and write, or read, write and delete.
  The app then calls `GET/POST /oauth/requests/:id(/approve|/deny)` with the Firebase session.
- **Token:** `POST /oauth/token` exchanges a single-use, 5-minute code. Access tokens last 1 hour; refresh tokens last 30 days, rotate on each use, and a reused refresh token is rejected.
- **Storage:** each approval is a grant in `mcp_grants`, listed in Settings → AI apps and revocable there. Codes, refresh tokens and access tokens are stored only as SHA-256 hashes.
- **Cross-origin:** discovery, registration and token endpoints accept any origin (no cookies or session).
- **Migration:** `cloud/mcp-oauth.sql`, applied after `cloud/mcp.sql`.

## Images from AI apps (`add_image`)

For apps that generate pictures (ChatGPT, Gemini) or find them:
- **Input:** `image_base64` (plain base64 or a `data:image/…;base64,` URL) or an https `image_url`.
- **Limits:** up to 2 MB, the app's per-file limit. The bytes are checked by their signature (PNG, JPEG, WebP or GIF only; SVG and anything else is refused, whatever its declared type).
- **Where it goes:** a new bullet with `caption` under `parent_id` (at `position`), or onto an existing bullet with `attach_to`. `credit` and `source_url` are kept with the image.
- **Cloud MCP** (sync v3 accounts):
  - the image is reserved against the account's attachment space (20 MiB, with the same quota checks as a device upload) and stored once in R2 under its SHA-256;
  - one commit then adds the media row and its asset-manifest entry, so devices download it like any image;
  - a retry with the same `idempotency_key` changes nothing;
  - accounts still on sync v2 get a clear error until a device updates them.
- **Local MCP (desktop):**
  - the desktop app checks the same limits and stores the image as an attachment before saving the note, so it syncs with that workspace;
  - the local server accepts requests up to 4 MB;
  - `image_url` downloads from the app window and can be refused by sites that block cross-origin requests; `image_base64` always works.
- **Request size:** the cloud MCP endpoint accepts requests up to 4 MB, room for one image as base64.

Not yet: Excalidraw drawings (they need a browser to render) and other attachment types.

## Deploying (staging)

The frontend deploy does not deploy the sync Worker. To enable MCP on staging:

1. Apply the additive migration to the staging D1 database `remo-sync-staging`:
   `npx wrangler d1 execute remo-sync-staging --remote --file cloud/mcp.sql` (it only creates `mcp_tokens` and
   `mcp_activity` with `IF NOT EXISTS`).
2. Deploy the sync Worker `remo-sync-staging` from this branch with the staging config, exactly as for earlier
   sync releases (see ENVIRONMENTS.md). `/health` then reports `mcp: 1`.
3. In the staging app, Settings → AI apps → Connect an app, then follow the shown setup for the AI app.

Tests: `tests/mcp.test.mjs` (end to end through `route`, including sync to devices) and the converter tests in
`tests/table.test.mjs`.
