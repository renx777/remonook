# Lookups: movies, TV, books, albums, anime and manga

Fill notes from public databases, and add new items by searching. Movies are covered in more detail in docs/MOVIE-SEARCH.md; everything there applies to the other kinds too.

## Turning it on for a collection

A collection gets lookups from a tag on its bullet or from its Trait recipe (Configure → Trait recipe for new items):

| Kind | Tag | Recipe | Sources |
|---|---|---|---|
| Movies | `#MovieSearch` | Movie shelf | TMDB or OMDb (your key) |
| TV shows | `#TVSearch` | TV shows | TMDB (your movie key) or TVmaze (no key) |
| Books | `#BookSearch` | Book shelf | Open Library (no key) |
| Albums | `#MusicSearch` | Albums | MusicBrainz + Cover Art Archive (no key) |
| Anime | `#AnimeSearch` | Anime | AniList (no key) |
| Manga | `#MangaSearch` | Manga | AniList (no key) |

The collection then shows **Add show / Add book / …** and **Update from {source}**. Any note inside it shows **Match on {source}**.

Existing Book shelf collections get **Add book** and **Update from Open Library** automatically.

## Traits each source fills

| Source | Traits |
|---|---|
| TMDB TV, TVmaze | Cover, Year, Creator, Network, Genre, Seasons, Episodes, Status, TMDB/TVmaze rating, link |
| Open Library | Cover, Author, Year (first published), Pages, Genre (subjects), link |
| MusicBrainz | Cover, Artist, Year, Type (Album, EP, single), Genre, link |
| AniList anime | Cover, Year, Studio, Format, Episodes, Genre, Status, AniList score (out of 10), link |
| AniList manga | Cover, Year, Author, Format, Chapters, Volumes, Genre, Status, AniList score, link |

The link Trait (for example `TVmaze: https://www.tvmaze.com/shows/44933/severance`) makes later updates exact. Your own `Rating` Trait is never touched. An existing `Poster` Trait is updated instead of adding `Cover`.

**Traits to fill** is remembered per kind on this device. Older movie choices carry over.

## Choosing a source

TV has two sources. TVmaze always works. TMDB appears once a TMDB key is connected in Settings → Connections → Movies. When both are available, the sheets show a **TMDB | TVmaze** switch, and the last choice is remembered for TV on this device. (For movies the default stays in Settings, as before.)

## Matching

The same as movies: saved link first; then title (also alternate titles, such as the romaji name of an anime) and year within one; then popularity; otherwise you choose from the top three. Changes are reviewed before **Apply**, which is one undoable step.

## Limits and good manners

- Requests go straight from the device to each provider, with credentials omitted and no referrer. Nothing passes through RemoNook.
- Open Library and MusicBrainz ask for about one request a second. RemoNook queues their requests per host and retries a "busy" reply (503/429) with a pause. An update of 50 albums therefore takes about a minute.
- **Update** runs two lookups at a time for keyless sources (three for keyed ones) and stops if a provider says it is busy or rejects a key.
- Some albums and books have no cover. The sheet shows a placeholder; the Cover Trait may then point at a missing image, which you can delete.
- Credits are shown in each sheet: TMDB's non-endorsement line, TVmaze (CC BY-SA), Open Library, MusicBrainz and the Cover Art Archive, and AniList.

## For developers

- Sources live in `src/lookup-sources.mjs`. Each one is a description: `search`, `details`, `fields` (field id → Trait), `idTrait`, `link`, `idFromLink`, `key` and `credit`. Adding a source never needs new UI.
- `src/MovieSearch.tsx` renders the Add, Update and Match sheets for every kind.
- Tests: `tests/lookup-sources.test.mjs` (recorded responses) and `scripts/e2e-lookups.mjs` (mocked APIs, desktop and phone).
- Next sources are listed in docs/CONTENT-SOURCES-RD.md (Wave 2: RAWG games, Podcast Index, Last.fm).
