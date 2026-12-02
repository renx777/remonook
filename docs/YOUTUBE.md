# YouTube in RemoNook

Status: web staging. The YouTube Data API key lives only on the staging sync server.

## What it does

YouTube videos and playlists become **ordinary notes with Traits**, so everything collections already
do works on them: Grid / List / Table, sort, filters, group, saved views, totals, covers, Smart
Collections, search, and the AI-app tools (`set_traits`, `create_collection` with kind `video`).

**Traits (the `video` recipe):**

| Trait | Example | Why |
|---|---|---|
| Cover | thumbnail URL | grid covers |
| Channel | Rust Teacher | group or filter by channel |
| Minutes | 12.5 | a plain number: sort, `is less than` filters, and the table's *Sum* total (a course's watch time) |
| Length | 12:30 | readable length |
| Published | 2025-02-10 | sorts correctly |
| Status | To watch / Watching / Watched | filter; drives a playlist's Watched count |
| YouTube | `https://www.youtube.com/watch?v=…` | the link; also how refreshes find the video again |

## Using it

1. **A video link in any note.** Under the player, RemoNook shows title · channel · length.
   - **Save as Traits** adds the Traits above to that note.
   - **Add N chapters** adds the video's chapters (`0:00 Intro`, …) as child bullets you can write under.
     They are plain text, so each chapter doesn't become another player. The card's **Chapters** list
     links to each moment.
   - A lesson with a YouTube trait opens with video and editable notes side by side,
     or stacked on a narrow screen. Playback starts when you press Play. Use
     **Hide video** to focus on the outline.
   - The bar at the bottom of Notes plays, pauses, skips 10 seconds, and sets speed. While typing in
     the notes use Alt+Shift with Space to play or pause, Left or Right to skip,
     and Up or Down to change speed.
   - **Screenshot** asks you to share the RemoNook tab for the first capture in
     a lesson. More captures reuse the active share. **Stop tab sharing**, hiding
     the video, or leaving the lesson ends sharing. For a paused lesson it
     briefly plays around the selected point to let YouTube's controls fade,
     adds a nearby frame to the notes, then restores the paused timestamp.
     Browsers without compatible tab capture can attach an image instead.
2. **A YouTube collection.** Tag a bullet `#views #YouTubeSearch` (or use the `video` recipe).
   - **Add video** pastes a link (instant, almost free) or searches. A search runs when you press Enter,
     because each search uses part of the shared daily allowance.
   - New videos start as **Status: To watch**. **Update from YouTube** refreshes details for items that
     have a YouTube link. It never searches by title and never touches Status.
3. **Playlists and courses.** In **Add video**, switch to **YouTube playlists** and paste a playlist link
   or search. Alternatively, on a playlist link's card, choose **Import as collection**.
   - The playlist becomes its own `#views` collection with Grid as its default, the `video` recipe, one item per
     video, and saved views **To watch** and **Short ones** (under 15 minutes).
   - The playlist keeps Channel, Videos, its YouTube link and **Watched: 3/24**. The count follows its
     items' Status (Watched, Done or Finished).
   - **Start course** opens the first unwatched lesson. **Mark watched** on a lesson card
     updates the existing Status Trait and course progress.
   - **Check for new lessons** appends videos added to the playlist since (matched by link). Edited items are
     never rewritten.
   - From an open lesson, **Previous** and **Next** follow the playlist’s bullet order.
   - Inside a parent collection, an imported playlist lists like any item, with its Traits. Other
     sub-collections stay hidden, as before.

## Apple app playback

macOS and iPad open the embedded player through RemoNook's HTTPS video page so
WebKit can send YouTube the site's referrer. The page receives the video ID and
playback commands. It does not receive the workspace, account session, or notes.
The player still offers **Open on YouTube** when a video can't be embedded.

## Capture to notes

The camera in the lesson Notes bar captures the visible video and adds it as a
child bullet with an image. On Windows it uses WebView2 CapturePreview, on
macOS and iPad it uses the in-app WKWebView snapshot, and on Android 8 and
later it uses PixelCopy with a supported Android System WebView. Native apps
crop the snapshot in memory and attach only the player image. A timestamp on
the attached image seeks the lesson player when it is open.

The paperclip imports an existing image. When capture is unavailable or the
app receives a blank frame, **Add timestamp** saves the video position as a
note. On Chromium web, the camera uses permission to share the current tab
and reuses that permission within the lesson.

## How it works

- **Server** (`cloud/youtube.mjs`): signed-in GET routes under `/youtube/`.
  - `videos?ids=` takes up to 50 ids per call.
  - `playlist?id=` returns up to 500 videos, with their durations.
  - `search?q=&type=video|playlist` returns 10 results.
- **The key:** the Worker secret `YOUTUBE_API_KEY` on `remo-sync-staging`, set in Cloudflare. It is never in
  code, config, responses, logs or the cache. `/health` reports `youtube: true` when it is set.
- **Quota:** one key has 10,000 units a day, shared by everyone.
  - Videos and playlists cost 1 unit per 50 videos; a search costs 100.
  - Answers are cached in R2 under `youtube-cache/`: videos for 24 h, playlists for 1 h, searches for 6 h.
    The Cache API is not used because it does not work on workers.dev.
  - Each account gets 25 searches a day (cached repeats are free). When Google reports the daily quota is
    used up, the server stops asking for an hour and says so.
- **Client** (`src/youtube.mjs`, `src/youtube-client.ts`): calls the server with the Firebase token.
  Video lookups made within 40 ms are batched into one call.
  - Lookup sources `youtube` and `youtube-playlists` live in `src/lookup-sources.mjs`. They reuse the
    lookup sheets (`src/MovieSearch.tsx`).
  - The card is `src/YoutubeDetails.tsx`.
  - Signed out, or on a server without a key, YouTube players look exactly as before.
- **Watched counts:** `syncListProgress` (`src/lookup-progress.mjs`) recounts a collection that already
  keeps a Watched Trait whenever one of its items' Status rows changes. Ordinary collections are never
  given one.

## Privacy

- Video ids, playlist ids and search words go to RemoNook's sync server and from there to Google, never
  with your notes.
- Results are cached on the server without account details. The search allowance keeps a per-account
  count for the day.

## Not included

- Transcripts: the Data API only gives captions for videos you own.
- Uploading, and channel subscriptions that add videos automatically.
- Summaries. For AI summaries of a video, see [AI-LOCAL-AND-ACTIONS-RD.md](AI-LOCAL-AND-ACTIONS-RD.md):
  Gemini can watch a public YouTube link.
