# Tags

Design canvas: https://claude.ai/artifact/CWzDJ2JxgvbNXSvVM6dBFy (private to the owner).

## Shipped

- `src/tags.mjs`: tag parsing and index. Tags are `#word`, nested with `/` (`#study/ml`),
  case-insensitive (key is lower case; label keeps the first spelling). `tagMatches` treats a
  parent as matching its sub-tags. Search (`relations.mjs` `matchesQuery`, `search.mjs`) follows the same rule.
- Sidebar (`OutlineSidebar` in `src/OutlineChrome.tsx`): a Tags tree replaces the notes tree.
- Tag page header (`src/TagHeader.tsx`): shown in Notes when the search is exactly one tag.
- `#` autocomplete: tag mode of `InlineConnections` in `src/Connections.tsx`.
- Smart tags (styling only, `smartTagClasses` in `src/relations.mjs`, styles in `src/tags.css`):
  `#imp`/`#important`/`#urgent` ring, `#done`/`#complete` strike and dim, `#later`/`#someday` dim until hover,
  `#key`/`#highlight` row band, `#private` blur until hover or focus.

## Tag settings and behaviours (shipped)

- Settings live in the synced workspace as `web.tags = { [key]: { color?, icon?, description?, pinned?, effect? } }`,
  read through `sanitizeTagSettings` (invalid values are dropped, never thrown). The sync server does not validate
  `web.tags`; like `web.starredSearches` it is free-form workspace data.
- Built-in smart tags (`BUILTIN_TAGS` in `src/tags.mjs`) give defaults; a user's settings override them, and sub-tags
  inherit colour, icon and effect from their parent.
- Effects: ring, band (in the tag colour), dim, blur, strike, checkbox (`#todo` ⇄ `#done`), question (`?` bullet,
  `#answered` closes it), quote. Icons replace the bullet dot.
- Settings dialog (`src/TagSettings.tsx`): from ⋯ or right-click on a sidebar tag, or "Tag settings" on a tag page.
  Rename everywhere (merges when the new name exists; sub-tags and settings follow; formatting stays on its text),
  remove from every bullet, icon, colour, effect, pin, description. Each is one undo step.
- Sidebar: pinned tags first, sort (most used, recent, A–Z), and a Pinned section listing `#pin` bullets.
- On leaving a bullet: `#today`/`#tomorrow` become its date; `#review` makes it a flashcard (kind QUESTION).
- Tag page for a question tag lists open questions with "Make flashcards".

## System and pinned tags in the # menu (shipped)

Typing `#` in a bullet opens the tag menu:
- **Just `#`:** pinned tags first (alphabetical), then up to four recently used tags, then system tags you have not used yet. At most 8 rows.
- **After letters:** exact match, then prefix, then sub-tag prefix, then "contains". Within a level, pinned tags come first, then your used tags, then system tags.
- **System tags** (`SYSTEM_TAGS` in `src/tags.mjs`) carry a "System" badge and a one-line description. They insert in their proper form, e.g. `#MovieSearch`. The list:
  - `#views`, `#query`, `#traits`, `#review`, `#today`, `#tomorrow`, `#pin`;
  - the styling tags `#todo`, `#done`, `#imp`, `#later`, `#private`, `#highlight`, `#idea`, `#question`, `#quote`;
  - the lookup tags `#MovieSearch` … `#PodcastSearch`.
- **Pinned tags** use the existing `pinned` tag setting (synced in `web.tags`): the same pin puts a tag at the top of the sidebar and of the menu. Pin or unpin from the pin button on each row, from tag settings, or with "Pin #name for later" for a tag that is not in any note yet. System tags have no pin; your pinned list stays yours.
- **Settings → Appearance → "Suggest system tags"** hides system rows on this device. Tags already in your notes are still suggested.

Tests: `tests/tag-menu.test.mjs`.

## Possible follow-ups

- A Dashboard widget for `#pin` bullets.
- Hiding the tag text and showing only its effect.

## Pinboard

`#pin` shows the original bullet and its children as a live Pinboard card. The
bullet action menu can add or remove it. Mirrored pins resolve to their original.
Archived cards retain the tag and source but leave sidebar Pinned shortcuts;
restore from Pinboard's Archive section. See [PINBOARD.md](PINBOARD.md).

## Supertags (web staging preview)

Enable **Settings → Supertags** to promote an ordinary tag into a reusable note
structure. Definitions provide shared typed fields, defaults, text templates and
explicit inheritance; values remain ordinary Traits bullets. Tag pages offer
saved Outline/Table/Grid/Compact List views and explicit bulk/local actions.
`#views` is not inserted automatically. Existing system tags keep their behavior.
See [SUPERTAGS.md](SUPERTAGS.md) for setup, compatibility and staging validation.
