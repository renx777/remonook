# Pinboard

Pinboard is one workspace board of live outline branches. Existing `#pin` bullets
appear automatically. Open **Pinboard** beside Notes (phone: **More → Pinboard**).
The same pins remain available in the sidebar.

## Try it

1. Add `#pin` to a bullet, or choose **Pin to Pinboard** from its action menu.
2. Open Pinboard. Each card shows its heading, up to 24 child rows across three
   levels, its source and one available local image. Open the card to edit its
   complete original branch. Checklists can also be checked directly on the card.
3. Use the colour button for a gentle card tint. Drag the handle to reorder, or
   focus it and use Space, arrows and Space. **Move card** also offers earlier/later.
4. Search headings and descendants, or filter by a heading's existing tag.
   Clear filters to reorder the board.
5. **Archive** hides a card from the board and sidebar Pinned shortcuts. Its note
   and `#pin` stay intact. Restore it from the Archive section. **Unpin** removes
   the tag without deleting the source or its children.
6. **Take a note…** creates an Inbox note, pinned here. Enter a heading and text,
   optionally a checklist, images, colour and text formatting. Checklist Enter splits
   an item, Backspace removes an empty item, and multiline paste creates items. Capture expands in place. **Close**, Escape or clicking outside saves a nonempty
   composer; **More → Keep draft** closes without insertion. Text drafts recover on this
   device after reload. Selected files stay in memory: save before leaving.

Use **Open original** to navigate to the normal note. Ordinary save, undo, offline
editing, synchronization and full backups apply. A mirror resolves to its original;
explicit pins on a parent and child remain separate cards. If a source disappears
while its editor is open, the last available text stays copyable.

## Data and performance

Membership uses existing system tags; no duplicate note content is created.
`web.pinboard = {version:1,cards:{[sourceId]:{color?,rank?,archived?}}}` contains only
presentation. Independent per-card fields merge through existing sync v3 buckets.
Ranks are fractional numbers; reorder does not move outline bullets. Concurrent
rank ties use source ids. Unknown colour values display the theme default.

The board loads lazily, initially mounts 24 cards and progressively loads more.
CSS Grid with measured row spans provides variable-height cards without another
layout library. Existing dnd-kit provides pointer and keyboard sorting. Preview
text is limited to 600 characters per row; full content stays in the editor.
Code/tables remain passive in previews, masks remain concealed and previews never
fetch embeds. Source text and formatting are preserved. Card colours use existing
theme/bullet tokens. Full backups preserve presentation; legacy Android exports
report their inability to include it.

Drafts use `accountLocalKey('pinboard-draft')`; account/workspace transitions remount
the app. Title, text, formatting, checklist mode, pin and colour choices are recoverable. An insertion failure
keeps the draft; retries recognize the existing note and do not duplicate it.
Attachments use the normal validation, budget and durable save paths. Save errors
remain visible and never imply pending edits are synchronized.

## Verification

`tests/pinboard.test.mjs` covers canonical membership, archive and colours, typed
pin transitions, idempotent Inbox insertion, checks, backups and simultaneous
source/presentation edits through sync v3. `scripts/e2e-pinboard.mjs` uses isolated
guest notebooks on local or staging only; it never edits signed-in user data.

Rollout is web staging only. No backend protocol, production or native release is
required. Follow ENVIRONMENTS.md before replacing an active staging branch.

## Screenshots

Synthetic guest notes, captured by the acceptance script:

- [Desktop board, light](pinboard-reference/desktop-light.png)
- [Phone board, dark](pinboard-reference/phone-dark.png)
- [Desktop branch editor](pinboard-reference/desktop-editor.png)
- [Phone branch editor](pinboard-reference/phone-editor.png)

- [Expanded inline capture](pinboard-reference/desktop-composer.png)
- [Phone inline capture](pinboard-reference/phone-composer.png)

See [PINBOARD-REFERENCE.md](PINBOARD-REFERENCE.md) for the reference design analysis.
