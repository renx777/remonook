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
