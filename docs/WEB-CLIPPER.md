# Web clipper (Chrome and Edge)

The RemoNook Clipper is a browser extension (Manifest V3). It saves the page you're reading, a selection or
a link into your **Inbox** in a click or two. For now it exists for **staging** only, installed with "Load
unpacked". Store listings and a production build come later, with a separate release decision.

## Install (staging)

1. Open the latest successful **Staging frontend** run in GitHub Actions and download the
   `remonook-clipper-staging` artifact.
2. Unzip it into a folder you'll keep. The browser loads the extension from that folder, so don't delete it.
3. Open `chrome://extensions` (Edge: `edge://extensions`), turn on **Developer mode** and choose **Load
   unpacked**. Then pick the folder: it's the one that holds `manifest.json`.
4. Pin **RemoNook Clipper (Staging)** to the toolbar if you like. **Alt+Shift+S** opens it too.
5. Click it, choose **Sign in to RemoNook**, sign in to staging if you're asked, and allow **RemoNook
   Clipper** to read and write.

To update, download the newer artifact, replace the folder's contents and press the reload icon on the
extension's card. You won't have to sign in again.

## What each save does

| Action | Where | Result |
|---|---|---|
| **Save page** | Popup, or right-click → *Save page to RemoNook* | A Bookmark (reused if you already saved that address) with the title and tags. With **Also keep a reader copy** on (the default), the bookmark also keeps a readable copy of the article, read from the page as you see it, so pages you're signed in to work. Also adds an Inbox note: the title, its `Source:` and your note. |
| **Save selection** | Popup (when text is selected), or right-click → *Save selection to RemoNook* | An Inbox note with the title, the `Source:` address and each quoted paragraph as a child bullet. No bookmark. |
| **Save link** | Right-click a link → *Save link to RemoNook* | A Bookmark of the link (no copy) and an Inbox note. |

In the Inbox you then file, link, make a task or schedule the note as usual ([INBOX.md](INBOX.md)). After a
right-click save, the toolbar icon shows ✓ for a few seconds, or **!** with the reason when you hover it.

## Limits and errors

- **Reader copy:** up to 2 MB, text and links only (no images, video, forms or scripts). It counts toward
  the account's 100 MiB article storage. If a page has no readable article, or the copy would be too large,
  the link is still saved and the popup says so.
- **Selection:** 20 KB, at most 60 paragraphs. Notes are up to 5,000 characters, titles 300, and you can
  add up to 20 tags.
- **Pages it can't save:** pages that aren't http(s), such as `chrome://`, `edge://`, files and the
  extension stores. The popup says so.
- **Duplicates:** each save carries an idempotency key, so a retry after a network error never saves twice.
  Saving the same page again on purpose adds another Inbox note and reuses the bookmark.
- **Signed out:** the access token refreshes on its own. If the refresh fails (for example after you disconnect
  the clipper in Settings → AI apps), the popup asks you to sign in again.

## Privacy

- **Reading pages:** the extension reads only the active tab, and only when you click a save. Nothing runs
  on pages in the background: no content scripts, and no access to all sites. The only site it may contact is
  the RemoNook API.
- **What it sends:** the address, the title, your selection, note and tags, plus the reader copy for **Save
  page**. That's all, and it goes only to RemoNook.
- **Sign-in:** OAuth 2.1 with PKCE through RemoNook's own consent screen (the same one AI apps use, see
  [MCP.md](MCP.md)). The clipper never sees your password. Its tokens stay in the extension's local storage.
  **Sign out** removes them, and disconnecting it in RemoNook (Settings → AI apps) ends access at once.

## How it works

- **The extension** (`extension/`):
  - `src/extract.ts` is injected into the tab on demand. It reads the canonical address, the title and the
    selection, and builds the reader copy (DOMPurify, then Readability; links are made absolute and media
    is dropped), like `src/local-article.ts` in the app.
  - `src/remonook.ts` handles sign-in (dynamic registration with `chrome.identity` redirect
    `https://<id>.chromiumapp.org/remonook`, then the authorize, consent and token steps) and saving.
  - `src/popup.ts` runs the popup and `src/background.ts` the right-click menus.
  - `src/clip-core.mjs` holds the pure helpers, which `tests/clipper-extension.test.mjs` tests.
- **Server:** the extension calls the MCP tool **`clip`** (`src/mcp-tools.mjs`) with a JSON-RPC
  `tools/call` to `/mcp`, authenticated with its bearer token.
  - **Reader copy:** before committing, `storeClipSnapshot` (`cloud/mcp.mjs`) checks the copy and stores it
    in R2 under its SHA-256 (the same storage as the bookmark reader).
  - **Commit:** one commit then adds the Inbox note, the bookmark and the link between them
    (`web.bookmarkSources`).
  - **Origins:** the Worker allows `chrome-extension://<32 letters a–p>` origins on `/mcp` only. Every other
    route still refuses them.
- **Build:**
  - `npm run build:extension` writes `dist-extension/staging/` (the API is
    `remo-sync-staging.remo-978fb.workers.dev`, the app `staging.remonook.com`) and
    `dist-extension/remonook-clipper-staging.zip`.
  - `npm run check:extension` type-checks the extension.
  - `node scripts/e2e-clipper.mjs` loads the build in Chromium against a mocked API and checks sign-in,
    Save page and Save selection. CI runs it in the staging workflow, which also uploads the artifact.
- **Production:** not set up. `scripts/build-extension.mjs` refuses any environment except staging until a
  production release is authorized.
