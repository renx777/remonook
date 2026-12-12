# Quick actions · Phase 1

## Scope

Make it possible to find a bullet action by its usual name in either menu.
Preserve the menu layouts, the note search index, keyboard bindings and the
underlying note, calendar and integration operations. The Settings and Help
redesigns are separate phases.

1. Define command IDs, search terms, shortcuts and routing in
   `src/commands.mjs`. Bind matching bullet actions by ID. The command
   palette uses shared scoring for actions and retains its note search.
2. Match names and aliases before prefixes. Match whole words so that
   searching for AI does not return Add traits. Allow a single typo or
   adjacent transposition in longer words only as a fallback in bullet menus.
3. Route page, media, pin, emoji, reminder, color and template commands
   to existing tools. Keep the current note when creating a child page.
4. Allow arrows and Enter from action search. Escape clears a search
   before leaving its menu. Respect composition and unavailable commands.
5. Reuse editor shortcut labels in the reference and update the flashcard
   walkthrough to match the menu.

## Acceptance checks

| Input | Expected behavior |
| --- | --- |
| task, todo, to-do, checkbox, chekbox | Find the task action |
| page | Create a child page in Notes |
| image | Offer adding an image first |
| youtube, video | Open media URL insertion |
| flashcard | Find Turn into flashcard question |
| pin | Pin or unpin the current bullet |
| colour, color | Offer the bullet colour swatches |
| template, emoji, reminder | Open the corresponding dialog |
| photo as a guest | Indicate sign-in is required and preserve the query on Enter |

Use Arrow Down in three-dot search and verify the first available
action receives focus. Try Enter directly on a task result. Check the
shortcut reference for checkbox and Ctrl + Alt + 0. Test in an isolated
guest workspace before testing authenticated integrations.

## Phase 2 · Browsing and layout

1. Open the three-dot menu on a regular bullet. Done, Pin, Star and Pane
   share one row. Formatting, insertion, connections, branch organization
   and study follow. Additional actions and the color swatches remain below.
   Preserve visibility rules for code, dividers and account-specific tools.
2. Keep search across the full menu. Open a category, scroll, and use
   All actions to return. Escape clears search before closing a category.
3. Type a bare slash. Show everyday tools first, then formatting, insertion,
   connections, organization, study, capture and AI. Each command appears
   once. Typing a query switches to relevance order across all groups.
4. Keep the selected description visible when space permits. Check keyboard
   wraparound, scrolling, the mobile keyboard viewport and a single match
   above a caret near the bottom of the window.

Run the command registry, editor, overlay and mobile action tests, then
repeat the guest checks on staging. Settings and Help remain separate.

## Phase 3 · Settings

- Group preferences under Workspace, Account & data, Integrations and
  Reference. Keep platform-specific panels gated by the same capabilities.
- Search a local list of setting names and synonyms. Search never reads
  notes, account data or key values. Use arrows to browse, Enter to open
  the first result, and Escape to clear the query from the navigation.
- Provide shortcuts within Appearance and Connections. Search for
  “font size”, “Gemini”, “TMDB”, “attachment” or “trash” to jump to the
  relevant controls. Recovery opens its disclosure without executing any
  action. Keep existing validation, storage and account handling intact.
- Keep All settings visible on narrow screens. Returning restores the
  query and focus. Direct links from the profile open the requested panel.

Run `node scripts/e2e-settings-layout.mjs` against a local guest build
on port 5193 or set `SETTINGS_URL` to the guest app URL. The check uses
isolated contexts at 1280, 390 and 320 px. Set `CHROMIUM_PATH` for a
system Chromium install. The Help redesign is separate.
