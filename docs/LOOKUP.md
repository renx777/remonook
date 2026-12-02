# Lookups: movies, TV, books, albums, anime, manga, games, podcasts and YouTube

Fill notes from public databases, and add new items by searching. Movies are covered in more detail in docs/MOVIE-SEARCH.md; everything there applies to the other kinds too.

## Turning it on for a collection

A collection gets lookups from a tag on its bullet or from its Trait recipe (Configure → Trait recipe for new items):

| Kind | Tag | Recipe | Sources |
|---|---|---|---|
| Movies | `#MovieSearch` | Movie shelf | TMDB or OMDb (your key) |
| TV shows | `#TVSearch` | TV shows | TMDB (your movie key) or TVmaze (no key) |
| Books | `#BookSearch` | Book shelf | Open Library (no key) |
| Albums | `#MusicSearch` | Albums | MusicBrainz + Cover Art Archive (no key), or Last.fm (your key) |
| Anime | `#AnimeSearch` | Anime | AniList (no key) |
| Manga | `#MangaSearch` | Manga | AniList (no key) |
| Games | `#GameSearch` | Games | IGDB (signed-in staging) or RAWG (your key) |
| Podcasts | `#PodcastSearch` | Podcasts | Apple Podcasts (no key), or Podcast Index (your key and secret) |
| YouTube | `#YouTubeSearch` | Video | YouTube videos or YouTube playlists, through RemoNook's server (sign-in; see [YOUTUBE.md](YOUTUBE.md)) |

The collection then shows **Add show / Add book / Add game / …** and **Update from {source}**. Any note inside it shows **Match on {source}**.

Existing Book shelf collections get **Add book** and **Update from Open Library** automatically.

## Traits each source fills

| Source | Traits |
|---|---|
| TMDB TV, TVmaze | Cover, Year, Creator, Network, Genre, Seasons, Episodes, Status, TMDB/TVmaze rating, link |
| Open Library | Cover, Author, Year (first published), Pages, Genre (subjects), link |
| MusicBrainz | Cover, Artist, Year, Type (Album, EP, single), Genre, link |
| AniList anime | Cover, Year, Studio, Format, Episodes, Genre, Status, AniList score (out of 10), link |
| AniList manga | Cover, Year, Author, Format, Chapters, Volumes, Genre, Status, AniList score, link |
| Last.fm | Cover, Artist, Genre (top tags), Last.fm listeners, link |
| RAWG | Cover, Year, Developer, Publisher, Platforms, Genre, Metacritic, Playtime, RAWG rating (out of 5), link |
| Apple Podcasts, Podcast Index | Cover, Host, Genre, Episodes, Latest episode, Feed (RSS address), link |
| YouTube | Cover (thumbnail), Channel, Minutes (a number), Length, Published, YouTube link; new items also get Status: To watch |
| YouTube playlists | Cover, Channel, Videos, YouTube link; the playlist becomes its own collection (see [YOUTUBE.md](YOUTUBE.md)) |

The link Trait (for example `TVmaze: https://www.tvmaze.com/shows/44933/severance`) makes later updates exact. Your own `Rating` Trait is never touched. An existing `Poster` Trait is updated instead of adding `Cover`.

**Traits to fill** is remembered per kind on this device. Older movie choices carry over.

## Keys for games, podcasts and music

**Settings → Connections → Games, podcasts and music** has a row for each keyed source, with the same choices as movie keys (This device, All my devices, Until reload). **Connect** checks the key with one search.

- **RAWG:** free for personal use. RAWG asks for a credit and a link, which the Add game sheet and the RAWG link Trait provide. Games need this key; without it the collection shows "Connect RAWG for games".
- **Podcast Index:** paste the API key and the API secret. Each request is signed on the device (SHA-1 of key, secret and time); the secret itself is never sent. With "All my devices", both are stored in synced settings.
- **Last.fm:** only the API key is needed. It adds listener counts and community tags; MusicBrainz stays the default album source.

## Choosing a source

TV, albums and podcasts can have two sources:
- **TV:** TVmaze always works; TMDB appears once a TMDB key is connected.
- **Albums:** MusicBrainz always works; Last.fm appears with a Last.fm key.
- **Podcasts:** Apple Podcasts always works; Podcast Index appears with its key and secret.

When both are available, the sheets show a switch (for example **TMDB | TVmaze**), and the last choice is remembered per kind on this device. For movies the default stays in Settings, as before.

## Episode and track lists

TV shows, anime, podcasts and albums can also bring in their episodes or tracks as checkboxes. This is off until you turn on **Add the episode list as checkboxes** (or **track list**) in the Add, Update or Match sheet. The choice is remembered per kind on this device.

```
Severance
  Traits
    Watched: 1/19
  Season 1
    [x] S1E1 · Good News About Hell · 18 Feb 2022
    [ ] S1E2 · Half Loop · 18 Feb 2022
  Season 2
    …
```

| Kind | Containers under the note | Item | Count Trait | From |
|---|---|---|---|---|
| TV | Season 1, Season 2, …, Specials | `S1E1 · Title · date` | Watched | TVmaze, or TMDB (all seasons in one request per 20) |
| Anime | Episodes | `E1 · Title` (numbered only when AniList has no titles) | Watched | AniList |
| Podcasts | Episodes | `Title · date · length`, the newest 20 | Listened | Apple Podcasts or Podcast Index |
| Albums | Tracks (Disc 1, Disc 2 … for multi-disc) | `1. Title · 4:44` | Listened | MusicBrainz (earliest official release) or Last.fm |

How it behaves:
- **Seasons and containers** are ordinary bullets under the note, collapsed when created.
- **Ticking a box anywhere** (outline, search, another view) updates Watched/Listened in the same undo step. Deleting or moving items recounts too.
- **Refreshing** with Update or Match only appends missing items (a new season, new podcast episodes). Items are matched by the text before the first " · ", so your ticks, edits and notes under an episode are kept. Nothing is deleted.
- **Not tasks:** these checkboxes stay off the Tasks page, calendar, reminders and break suggestions, like checkboxes inside a Traits block. Completed items hide like other completed checkboxes unless "show completed" is on.
- Only containers named Season N, Specials, Episodes, Tracks or Disc N, directly under a note in a TV, anime, podcast or album collection, count. A "Season 1" bullet anywhere else is an ordinary note.
- Manga chapters, books and games have no lists.

## Matching

The same as movies: saved link first; then title (also alternate titles, such as the romaji name of an anime) and year within one; then popularity; otherwise you choose from the top three. Changes are reviewed before **Apply**, which is one undoable step.

## Limits and good manners

- Requests go straight from the device to each provider, with credentials omitted and no referrer. Nothing passes through RemoNook, except YouTube: its key stays on RemoNook's sync server, so YouTube requests go through it (signed in; see [YOUTUBE.md](YOUTUBE.md)).
- Apple allows about 20 podcast searches a minute, so its requests are spaced three seconds apart.
- Open Library and MusicBrainz ask for about one request a second. RemoNook queues their requests per host and retries a "busy" reply (503/429) with a pause. An update of 50 albums therefore takes about a minute.
- **Update** runs two lookups at a time for keyless sources (three for keyed ones) and stops if a provider says it is busy or rejects a key.
- Some albums and books have no cover. The sheet shows a placeholder; the Cover Trait may then point at a missing image, which you can delete.
- Credits are shown in each sheet: TMDB's non-endorsement line, TVmaze (CC BY-SA), Open Library, MusicBrainz and the Cover Art Archive, AniList, RAWG, Apple Podcasts, Podcast Index and Last.fm.

## For developers

- Sources live in `src/lookup-sources.mjs`. Each one is a description: `search`, `details`, `fields` (field id → Trait), `idTrait`, `link`, `idFromLink`, `key` and `credit`. Adding a source never needs new UI.
- `src/MovieSearch.tsx` renders the Add, Update and Match sheets for every kind.
- Tests: `tests/lookup-sources.test.mjs` (recorded responses) and `scripts/e2e-lookups.mjs` (mocked APIs, desktop and phone).
- Lists: `episodes(id)` on each source returns groups; `src/lookup-progress.mjs` merges them, counts progress (`syncListProgress` runs in `commit` in `src/main.tsx`) and hides list items from `taskCatalog`.
- Keys are tested by `testProviderKey` in the same file; Connections rows are in `src/MovieConnections.tsx`.
- IGDB runs through the staging sync Worker with `IGDB_CLIENT_ID` and
  `IGDB_CLIENT_SECRET` as encrypted secrets. Signed-in staging users can select
  IGDB in **Add game**, **Match**, or **Update**. **Replace cover only** limits a
  reviewed update to the existing Cover or Poster trait. RAWG remains available
  with a device-local key.
- Comic Vine, Discogs and BoardGameGeek are future sources.
