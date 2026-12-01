# R&D: AI access to local vaults, and actions triggered from notes

November 2026. Status: research and proposal; nothing here is built yet unless marked **exists**.

## Questions

1. The cloud MCP (`docs/MCP.md`) reaches synced accounts. How can AI apps reach **local vaults**? These are device-only workspaces, folder workspaces, and phone and iPad vaults.
2. Can a note **trigger an action**? For example: put a YouTube link on a bullet, then choose "Summarize" or "Make a Q&A deck". (YouTube details, playlists and chapters as Traits are built: see [YOUTUBE.md](YOUTUBE.md).)

## What already exists

| Piece | What it does | Where |
|---|---|---|
| Cloud MCP | Tools over Streamable HTTP, sign-in with OAuth or tokens, version-checked writes, Trash for deletes | `cloud/`, `src/mcp-tools.mjs`, docs/MCP.md |
| Desktop local MCP | Windows/macOS app listens on `127.0.0.1` with a bearer token. Runs the **same tools** on whichever workspace is open, including device-only and folder vaults. `RemoNook --mcp` is a stdio bridge for Claude Desktop, Claude Code and Codex. | `src-tauri/src/local_mcp.rs`, `src/local-mcp.ts`, docs/DESKTOP.md |
| Folder workspaces | Keep a readable Markdown copy on disk | docs/WORKSPACES.md |
| In-app AI Assist | Workers AI (one pinned open model), a small daily budget, reviewed insertion of answers and study sets | docs/AI-ASSIST.md |
| Local sync | Pairs the user's computers and devices over the LAN (Noise, mDNS) | `src-tauri/src/local_sync.rs` |

So **local vaults on desktop are already reachable** by any MCP client on the same computer. The gaps:
- phone and iPad vaults;
- device-only vaults in the browser;
- actions started from inside RemoNook (today AI apps can only pull; RemoNook cannot ask them to do something).

## Part 1: Exposing local vaults

### 1a. Desktop (exists; finish and polish)
- Keep the local MCP as the main route.
- **One-click setup:** generate the Claude Desktop, Claude Code and Codex config snippets (stdio `RemoNook --mcp`) and offer Copy buttons. Some clients can also take a direct `http://127.0.0.1:<port>/mcp` URL plus a header.
- **Per-vault access:** a toggle for each vault saying whether AI apps may see it. Today the open workspace is exposed. Add a tool argument `workspace` and list only the opted-in vaults.
- **Read-only filesystem path:** folder workspaces' Markdown copies can already be read by Claude Code or a filesystem MCP. Document it, and say clearly that writes must go through RemoNook's MCP, which checks versions, keeps undo and uses Trash.

### 1b. Phones and iPad: reach them through a paired computer (recommended)
Mobile operating systems do not let an app run a reachable server in the background. The practical bridge is local sync:
- A device-only vault on the phone syncs to the user's paired computer.
- The computer's local MCP serves it.
- AI edits flow back to the phone on the next local sync.

No cloud and no new protocol. It needs the multi-vault support from 1a.

### 1c. Phones: platform assistants
- **Android AppFunctions** (Android 16+): apps declare functions that agents such as Gemini can call on the device, using an MCP-style schema. Gemini support is in private preview as of May 2026 ([Android docs](https://developer.android.com/ai/appfunctions?hl=en), [9to5Google](https://9to5google.com/2026/02/25/android-appfunctions-gemini/)). RemoNook could expose `search_notes`, `add_capture`, `read_page`, and `create_flashcards` limited to a chosen bullet.
- **iOS/iPadOS App Intents for Siri AI:** apps expose entities and actions. The developer preview is in iOS 27.3 betas (Nov 2026), and App Store availability is expected in spring ([Apple developer news](https://developer.apple.com/news?id=gdk2umrf), [eWeek](https://www.eweek.com/news/apple-siri-ai-developer-preview/)). Entities (notes, decks) go into the on-device Spotlight index. Intents can be marked as tools.
- Both platforms use the same tool definitions as `src/mcp-tools.mjs`. Generate the native wrappers from one schema so the three surfaces cannot drift.

**Recommendation:** prototype Android AppFunctions behind a flag when the Gemini preview opens wider. Do App Intents once App Store submission opens. Both are platform work in Kotlin and Swift inside the Tauri shells.

### 1d. Browser vaults: WebMCP (watch, prototype later)
- WebMCP lets a web page register tools that the browser's agent can call. Chrome has it in an origin trial, and the getter moved from `navigator.modelContext` to `document.modelContext` in 2026. Firefox and Safari have not committed ([DEV Community status](https://dev.to/ai-agent-economy/webmcp-in-2026-which-browsers-support-navigatormodelcontext-complete-compatibility-status-1oe4), [Spronta](https://www.spronta.com/blog/state-of-webmcp-july-2026/), [mcpplayground](https://mcpplaygroundonline.com/blog/what-is-webmcp)).
- This fits device-only vaults in the web app exactly. The page is the server, and the data never leaves the browser.
- Plan: a feature-detected adapter that registers the same tools when present. Ship it as opt-in only once a stable browser supports it.

## Part 2: Actions triggered from notes

### The interaction
- A bullet holding a link shows an **Actions** menu, reached from the bullet's ⋯ menu, the `/` slash menu, or a `#summarize` or `#qa` tag. This is the same pattern as `#MovieSearch`.
- Actions:
  - **Summarize**: child bullets.
  - **Key points**.
  - **Make Q&A deck**: flashcards under the bullet.
  - **Make MCQs**.
  - **Transcript highlights**: timestamps that link back into the video.
- Every result goes through the existing **review → accept** flow from AI Assist. It is inserted as ordinary notes, decks or MCQs with one undo step. Nothing is written without review.

### Who does the AI work: three engines, one action API
1. **BYOK provider (recommended default for media):** the user connects a key in Settings → Connections, exactly like TMDB/OMDb (device or synced, never in notes).
   - **Gemini** can take a **public YouTube URL directly** as video input. No transcript scraping is needed. The free tier allows 8 hours of YouTube video a day, and only public videos work ([Gemini video understanding](https://ai.google.dev/gemini-api/docs/generate-content/video-understanding)). This is the cleanest legal and technical path for "summarize this video".
   - Claude and OpenAI keys work well for text sources (articles, PDFs, notes) but cannot watch YouTube.
2. **In-app AI Assist (exists):** the Workers AI model. Good for short text actions. Its budget is too small for video, and it has no video input.
3. **The user's own AI app through MCP (desktop):** RemoNook cannot push a request into Claude Desktop or Claude Code. Instead:
   - **Action queue:** choosing "Ask my AI app" records a pending action (`web.aiActions`: id, bullet, kind, status).
   - **MCP tools:** new tools `list_pending_actions`, `get_action_context` and `complete_action(result_markdown)`. The result lands as a draft for review, not straight into notes.
   - **MCP prompts:** prompts such as `remonook_process_actions` and `remonook_summarize(bullet)`. Claude Code shows MCP prompts as `/mcp__remonook__…` slash commands. Desktop clients vary, and support for MCP sampling is uneven and possibly changing ([Claude Code prompts guide](https://pub.towardsai.net/mcp-prompts-in-claude-code-a-simple-guide-for-developers-2b7a8063f616), [desktop prompts issue](https://claudeissues.com/issue/75234-desktop-app-doesnt-surface-mcp-prompts-as-mcp-server-prompt-slash-commands-works), [client features overview](https://www.developersdigest.tech/blog/mcp-client-features-explained-2026)). Don't depend on sampling.
   - This keeps the model, the cost and the data choices with the user's own AI app. It also works for local vaults through 1a and 1b.

One `runAction(kind, bulletId, engine)` contract covers all three. An action declares its input (link, text, selection), its output kind (bullets, deck, MCQs) and its validator. The existing MCQ and flashcard validators are reused.

### YouTube specifics
- **Don't scrape transcripts.** The Data API's `captions.download` only works for videos the signed-in user can edit. Automated access to YouTube outside the API is restricted ([captions.download](https://developers.google.com/youtube/v3/docs/captions/download), [developer policies](https://developers.google.com/youtube/terms/developer-policies-guide)).
- Use what the bullet already has: title and channel from oEmbed. Send the **URL** to Gemini for the content.
- Users who paste a transcript into the note can use any engine.
- Store the source: each generated bullet records the video URL, and the timestamp where the model gives one. Answers stay "AI-generated".

### Automations (later)
- Rules that start actions without a click, e.g. "when a YouTube link lands in Inbox, draft a summary".
- They only draft and never accept. They run while the app is open, plus on the desktop tray app.
- Daily caps on the user's own key.

## Recommended plan

| Phase | Scope | Size |
|---|---|---|
| 1 | Action framework + Actions menu on link bullets; BYOK Gemini (YouTube URL) and BYOK Claude/OpenAI (text); review → accept; Summarize, Key points, Q&A deck, MCQs | Medium |
| 2 | Desktop MCP: multi-vault opt-in, setup snippets, action queue tools and MCP prompts | Medium |
| 3 | Phones through the paired computer (local sync + desktop MCP); document | Small |
| 4 | Android AppFunctions prototype (flagged) | Medium, platform-dependent |
| 5 | iOS App Intents / Siri AI once App Store submission opens | Medium |
| 6 | WebMCP adapter for browser vaults, once a stable browser ships it | Small |

Owner decisions needed before Phase 1:
- Which BYOK providers to offer first (proposed: Gemini for video, Claude for text).
- Whether provider keys may use the same "All my devices" sync option as movie keys.
