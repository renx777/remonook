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

## December 2026 update

- **Undo:** colour, archive, unpin, move and board changes show a toast with **Undo**. One undo
  reverts the whole action, including bulk actions.
- **Boards:** `#pin/<name>` puts a card on a named board, for example `#pin/Work`. Board tabs (All · Work ·
  Home…) appear once a board exists. **⋮ → Board** moves a card, or **New board…** creates one. A board
  is only the pin tag, so it syncs and backs up like any text.
- **Dates:** a card shows its bullet date as a chip (Today, Tomorrow, 12 Dec), with overdue dates in red.
  Selecting the chip changes the date.
- **Checklists:** checked top-level items fold under **Show N checked items**.
- **Filters and order:** the tag filter takes several tags plus **Untagged**. **⋮** also has **Move to
  top / bottom**, and moves announce the new position.
- **Selecting:** the list icon starts selection. Choose cards, then colour, archive, restore or unpin
  them together.
- **Cleaner cards:** system tags such as `#views` and `#todo` aren't shown as chips. Checked items are
  muted. The drawing tool uses a brush icon.
- **Touch screens:** cards keep only the pin and **⋮**. The ⋮ menu holds colour, archive, move, board,
  select and unpin.
- **Editor:** bullets and arrows stay quiet until you point at a row. On phones, **Back** is at the top
  left.
- **Sidebar:** it shows the first three pinned cards and "All N on Pinboard". `#pin` tags no longer
  appear under Tags. Pinned tags are now called **Favourite tags**.
- **Inbox:** a new note saved unpinned shows "Saved to Inbox · Open".

## Password masks (January 2027)

A card's menu has **Mask with password**. The first mask asks for a Pinboard password (at least 4 characters), which is stored once per account as a salted PBKDF2-SHA256 hash string in `web.pinboard.lock` and syncs to every device. The card's `masked` flag lives in `web.pinboard.cards[id]` beside colour and archive.

- A masked card shows a lock and "Masked note" on the Pinboard, the Dashboard pins widget and the sidebar shortcut. Its title, children, image, tags, reminder and source are hidden, search and filters skip it, and its text is not in the page.
- Entering the password opens the note. It stays visible until **Lock again**, leaving Pinboard or the app going to the background. Five wrong tries wait 30 seconds.
- **Remove mask** shows the card always. **Change password…** needs the current password. **Forgot password?** removes the password and every mask only after the person signs in to their RemoNook account again (Firebase reauthentication with Google or the account password; a different account is refused). A device that is not signed in cannot reset it. No note text changes.
- The mask is a privacy screen, not encryption. The note stays readable in the notes outline, in app search, in backups, through MCP and in sync. A card is only masked while a password exists.
- Check: `node --test tests/pin-mask.test.mjs tests/pinboard-ui.test.mjs`, and `node scripts/e2e-pin-mask.mjs` against a local build (guest only).

## Google Keep comparison (December 2026)

Keep is the reference. What RemoNook now matches, and what it leaves out on purpose:

| Keep | RemoNook Pinboard |
|---|---|
| Take a note / list / drawing / image, plus a voice note | Same capture bar, plus a **mic**: it creates a pinned "Voice note" and dictates into it (needs sign-in; RemoNook AI transcribes). |
| Remind me (Later today, Tomorrow, Next week, pick a date) | **⋮ → Remind me** creates a Calendar reminder for the card, shown as a 🔔 chip (select it to remove it). **Pick a date…** sets the bullet date. |
| Labels | Tags as chips, plus named **boards** (`#pin/<name>`). |
| Colours | Same 9 colours plus the default. |
| Archive, Delete, Make a copy | **Archive**, **Delete note** (to RemoNook's Trash, with Undo) and **Make a copy** (next to the original). |
| Show/hide checkboxes, Uncheck all, Delete checked items, checked items at the bottom | All four, in **⋮**. Checked items fold under "Show N checked items". |
| Search by type and colour | **Filter**: types (checklists, images, links, dates/reminders), colours and tags. |
| Grid or list view | **List view** toggle (desktop), remembered. |
| Select several cards | **Select**: colour, archive or restore, unpin or delete together. |
| Swipe to archive (phones) | Swipe a card sideways on a touch screen. Undo is offered. |
| Keyboard shortcuts | `c` new note · `l` new list · `/` search · `j`/`k` next or previous card · Enter open · `e` archive · `x` select · `?` help. |

**Left out on purpose:**
- **Collaborators:** accounts aren't shared.
- **Location reminders:** these would need background location access.
- **Background images on cards:** colours keep cards readable in both themes.
- **Link previews that fetch websites:** cards never contact other sites. Links stay clickable.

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

`tests/pinboard.test.mjs` and `tests/pinboard-boards.test.mjs` (boards, chips, dates, folding, edge moves, bulk actions, copies, checklist tools, reminders and type filters) cover canonical membership, archive and colours, typed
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
