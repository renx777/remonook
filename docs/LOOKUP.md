# Lookups: movies, TV, books, albums, anime, manga, games and podcasts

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
| Games | `#GameSearch` | Games | RAWG (your key) |
| Podcasts | `#PodcastSearch` | Podcasts | Apple Podcasts (no key), or Podcast Index (your key and secret) |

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

## Matching

The same as movies: saved link first; then title (also alternate titles, such as the romaji name of an anime) and year within one; then popularity; otherwise you choose from the top three. Changes are reviewed before **Apply**, which is one undoable step.

## Limits and good manners

- Requests go straight from the device to each provider, with credentials omitted and no referrer. Nothing passes through RemoNook.
- Apple allows about 20 podcast searches a minute, so its requests are spaced three seconds apart.
- Open Library and MusicBrainz ask for about one request a second. RemoNook queues their requests per host and retries a "busy" reply (503/429) with a pause. An update of 50 albums therefore takes about a minute.
- **Update** runs two lookups at a time for keyless sources (three for keyed ones) and stops if a provider says it is busy or rejects a key.
- Some albums and books have no cover. The sheet shows a placeholder; the Cover Trait may then point at a missing image, which you can delete.
- Credits are shown in each sheet: TMDB's non-endorsement line, TVmaze (CC BY-SA), Open Library, MusicBrainz and the Cover Art Archive, AniList, RAWG, Apple Podcasts, Podcast Index and Last.fm.

## For developers

- Sources live in `src/lookup-sources.mjs`. Each one is a description: `search`, `details`, `fields` (field id → Trait), `idTrait`, `link`, `idFromLink`, `key` and `credit`. Adding a source never needs new UI.
- `src/MovieSearch.tsx` renders the Add, Update and Match sheets for every kind.
- Tests: `tests/lookup-sources.test.mjs` (recorded responses) and `scripts/e2e-lookups.mjs` (mocked APIs, desktop and phone).
- Keys are tested by `testProviderKey` in the same file; Connections rows are in `src/MovieConnections.tsx`.
- Next sources (Wave 3: IGDB, Comic Vine, Discogs, BoardGameGeek) need native fetch or an owner-approved Worker proxy; see docs/CONTENT-SOURCES-RD.md.
