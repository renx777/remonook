# Live query blocks and the local graph (December 2026)

## Live query blocks

Write `#query` followed by a search at the start of a bullet:

```
#query is:todo #work
#query date:this-week has:link
#query trait:status:reading
```

Under that bullet RemoNook lists every matching bullet, and the list stays up to date as you write, tick or move
notes:

- **Search language:** the same as the search box (`src/search.mjs`): words, `#tags`, `is:todo`, `is:complete`,
  `date:`, `changed:7d`, `has:image`, `trait:` and the rest.
- **Results:** the first 20 matches, each with its path, plus the total count. Click a result to open it.
- **Left out:** the query bullet, its children, other query blocks, code blocks and Traits rows.
- **Collapsing:** a collapsed query bullet hides its results.

`#query` is a system tag (`SYSTEM_TAGS` in `src/tags.mjs`), so it is suggested in the tag menu and hidden in reading
view. There is nothing to sync except the bullet text.

**Code:** `src/query-block.mjs` (`queryOf`, `queryResults`), `src/QueryBlock.tsx` and `src/query-block.css`.

## Local graph

Open a page and expand **Connections** at the bottom. **Local graph** shows:

- the page in the centre;
- **ring 1:** notes it links to, notes that link to it, and its tags;
- **ring 2 (dashed):** notes linked to or from those notes.

Links written in the page's children count as the page's own. At most 24 items are shown, so it stays fast on large
outlines. Click a note to open it, or a tag to see everything with that tag.

**Code:** `src/local-graph.mjs` (pure, bounded) and `src/LocalGraph.tsx`. The styles are in `src/connections.css`.

## Tests

- `tests/pkm-capture.test.mjs`: query parsing, exclusions and the cap; graph hops, tags, limit and layout bounds.
- `scripts/e2e-pkm-capture.mjs`: a query block updating live and opening a result, then the local graph showing a
  backlink, a second hop and a tag, opening a note, on desktop light and phone dark with no overflow. Set
  `PKM_URL=https://staging.remonook.com` for staging (guest data only).
