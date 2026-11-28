# R&D: Lookup sources beyond movies

November 2026. Status: Waves 1 and 2 are built (see docs/LOOKUP.md). Wave 3 is research. Podcasts use Apple Podcasts search (keyless, browser-direct, checked November 2026) as the default, with Podcast Index as the keyed option.

The aim is one "Lookup" feature with the same Add, Update and Match buttons, review screen, key handling and trait mapping as MovieSearch. Behind it sit interchangeable sources, one per content type.

## What decides whether a source fits

- **Key:**
  - None needed: best.
  - Per-user key: the user brings their own (BYOK), like TMDB.
  - App OAuth secret: needs a server.
- **Browser-direct (CORS):** can the web app call it directly? If not, it needs either the native apps (Tauri can fetch without CORS) or a RemoNook Worker proxy. A Worker deploy needs separate owner approval.
- **Terms:** attribution, non-commercial clauses, caching limits, AI-training bans.
- **Data:** cover image, year, creators, genres, length, ratings, a stable id and link (for exact re-matching).

Values marked "verify" come from community or third-party sources, or conflicted between sources. Confirm them before building.

## TV series

| Source | Key | Browser-direct | Limits | Terms | Fields | Verdict |
|---|---|---|---|---|---|---|
| **TMDB TV** (`/search/tv`, `/tv/{id}`) | BYOK (already connected) | Yes | Generous | Attribution, non-endorsement line | Poster, first air year, creators, genres, seasons, episodes, status, rating, networks | **Default.** Reuses the movie connection; adds Seasons, Episodes and Status |
| **TVmaze** | None | Reported yes (verify) | About 20 calls per 10 s per IP; cached hits are free | CC BY-SA; commercial use reportedly fine with credit (verify) | Image, premiered, network, genres, status, rating, schedule, episodes | **Keyless fallback**: works with no setup ([TVmaze API](https://www.tvmaze.com/api), [commercial-use thread](https://www.tvmaze.com/threads/6552/using-posters-and-data-from-tvmaze-api-on-a-commercial-website)) |
| OMDb (`type=series`) | BYOK (already connected) | Yes | Per key | — | Poster, years, IMDb rating, genre, total seasons | Optional, through the existing OMDb connection |
| TheTVDB | Paid or licensed key | Verify | — | Licensing tiers | Rich episode data | Skip for now ([TheTVDB](https://thetvdb.com/api-information)) |

## Books

| Source | Key | Browser-direct | Limits | Terms | Fields | Verdict |
|---|---|---|---|---|---|---|
| **Open Library** | None | Yes | 1 req/s anonymous, 3 req/s when the User-Agent identifies the app and a contact | Open data; send an identifying User-Agent | Cover (Covers API), authors, first publish year, ISBN, pages, subjects, editions | **Default**: no key ([Open Library API](https://openlibrary.org/developers/api)) |
| **Google Books** | API key (BYOK or app key) | Yes | Per-project quota (figures conflict, verify) | Google API terms | Cover, authors, published date, pages, categories, description, ISBN, publisher | **Second source**: better descriptions and covers for recent books ([Using the API](https://developers.google.com/books/docs/v1/using)) |
| Hardcover | Personal token | Verify | Reported 60 req/min (verify) | Verify | Ratings, series, reading-list sync | Later: good for people who track reading there |
| Goodreads | — | — | API retired | — | — | Not possible |

## Video games

| Source | Key | Browser-direct | Limits | Terms | Fields | Verdict |
|---|---|---|---|---|---|---|
| **RAWG** | BYOK key (query parameter) | Yes | Free quota per month (20k or 50k, verify) | Attribution plus a link on every page using the data; commercial terms differ between ToS and docs (verify) | Cover, release date, platforms, genres, Metacritic, playtime, developers | **Default for games** with BYOK and a visible RAWG credit ([ToS](https://rawg.io/tos_api), [docs](https://rawg.io/apidocs)) |
| IGDB (Twitch) | Twitch client id + secret (OAuth) | **No** | — | Twitch terms | Most complete data | Native apps, or a Worker proxy later ([Twitch forum](https://discuss.dev.twitch.com/t/igdb-authentication-and-tokens-need-server-app/28394), [igdb-ts note](https://github.com/AaronWLChan/igdb-ts)) |
| Steam store | None (unofficial store endpoints) | No | — | Unofficial | Price, tags, header image | Skip |

## Music (albums, artists)

| Source | Key | Browser-direct | Limits | Terms | Fields | Verdict |
|---|---|---|---|---|---|---|
| **MusicBrainz + Cover Art Archive** | None | API yes; covers verify | About 1 req/s per IP; must send an identifying User-Agent | Open data (CC0 core) | Album or artist, year, label, tracks and length, MBID, cover | **Default**: no key. Throttle to 1/s and back off on 503 ([rate limiting](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting), [Cover Art Archive API](https://wiki.musicbrainz.org/Cover_Art_Archive/API)) |
| Last.fm | Free API key | Yes | Moderate | Attribution | Listeners, tags, similar artists, images | Optional extra for tags and popularity |
| Discogs | Personal token for images | Verify | Rate-limited per app | Image API through OAuth; no limit dodging | Pressings, labels, formats | Later, for vinyl collectors ([API terms](https://support.discogs.com/hc/en-us/articles/360009334593)) |
| Spotify | OAuth app | — | Since Feb 2026: new development-mode apps need Premium, 1 client id, 5 users, fewer endpoints | Non-commercial in dev mode | — | **Avoid** ([Spotify update](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security), [migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)) |
| iTunes Search | None | Not confirmed (JSONP exists) | About 20 calls/min | Apple terms | Album art, genre, release date, track list | Possible keyless fallback if CORS works ([Search API](https://performance-partners.apple.com/resources/documentation/itunes-store-web-service-search-api/)) |

## Anime and manga

| Source | Key | Browser-direct | Limits | Terms | Fields | Verdict |
|---|---|---|---|---|---|---|
| **AniList** (GraphQL) | None for public data | Yes (verify) | About 90 req/min (verify) | Non-commercial free; commercial by request (verify) | Cover, season and year, studios, genres, episodes and chapters, score, MAL id | **Default** for anime and manga |
| Jikan (unofficial MyAnimeList) | None | Yes | Strict | Unofficial | MAL scores | Fallback only |

## Podcasts

| Source | Key | Browser-direct | Fields | Verdict |
|---|---|---|---|---|
| **Podcast Index** | Key + secret; each request signs a SHA-1 header with a timestamp | Yes (the hash is computable in the browser) | Artwork, author, categories, episode count, feed URL | **Default** (BYOK, free) |
| iTunes Search (`media=podcast`) | None | Not confirmed | Artwork, genre, feed URL | Fallback if CORS works |

## Board games

| Source | Key | Browser-direct | Terms | Verdict |
|---|---|---|---|---|
| BoardGameGeek XML API | App registration token (required since fall 2025) | Verify | **Non-commercial only; "Powered by BGG" required; AI-training use banned** | Only as a user-BYOK, personal-use option, if at all ([XML API terms](https://videogamegeek.com/wiki/page/XML_API_Terms_of_Use), [registration note](https://unpkg.com/@kfijolek/boardgamegeekclient@2.0.1/README.md)) |

## Comics

| Source | Key | Browser-direct | Verdict |
|---|---|---|---|
| Comic Vine | Free key | No (needs a proxy) | Later, through native apps or a proxy |
| Open Library (graphic novels) | None | Yes | Covers most collected editions now |

## Recommendation

**Wave 1** (keyless or already-connected, all browser-direct; covers most use):

| Type | Source |
|---|---|
| TV | TMDB TV, with TVmaze as the keyless fallback |
| Books | Open Library, with Google Books as an option |
| Music | MusicBrainz + Cover Art Archive |
| Anime and manga | AniList |

**Wave 2** (BYOK, browser-direct):

| Type | Source |
|---|---|
| Games | RAWG |
| Podcasts | Podcast Index |
| Music extras | Last.fm |

**Wave 3** (needs native fetch or an owner-approved Worker proxy):
- IGDB
- Comic Vine
- Discogs images
- BoardGameGeek, personal-use only

## How it plugs in

Each source is a small description, so adding one never adds new UI:
- `search(query, year)`: results with id, title, year, image and popularity.
- `details(id)`: the full record.
- A field map: which result fields become which Traits.
- A `link(id)`, saved as a Trait so later updates match exactly.
- Key needs and the allowed host, which the app enforces.
- The attribution line to show.

A collection's recipe picks the type (Movie, TV, Book, Game, Album, Anime, Podcast). A per-sheet switch picks the source when more than one is connected, as with TMDB/OMDb today. `#MovieSearch` keeps working; the general tag would be `#lookup`.
