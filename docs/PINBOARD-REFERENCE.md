# Pinboard reference design

The owner's three reference images show one interaction sequence: a compact
capture bar above a masonry board; an expanded inline composer; and an existing
note opened in an overlay, with its actions along the bottom. Their private note
content is not used in fixtures, source or screenshots.

## Interaction and visual mapping

- **Capture:** centred 750 px bar with direct text, checklist, drawing and image
  entry points. It expands in place with title, body, pin state and a quiet action
  row. Close, Escape and clicking outside save. An empty capture creates nothing;
  More → Keep draft explicitly retains an unfinished draft without insertion.
- **Checklists:** editable items with real checkboxes. Enter splits the current
  item, Backspace removes an empty one, and multiline paste adds items. More →
  Edit checklist as text supports bulk entry. Text and checklist modes preserve
  content. Draft undo/redo includes text, colour, pin and formatting choices.
- **Cards:** automatic variable-height columns, thin borders, 10 px corners,
  readable note text, stronger paper colours, tag chips and image-led cards.
  Content gets the space previously used by source labels and permanent tools.
  Actions appear on hover/focus; touch devices keep them available. The pin lives
  at the upper-right. Explicit web/email links work without fetching their targets
  in the background. Tall previews remain bounded; opening shows the original.
- **Existing notes:** a 750 px overlay with a simple title and original branch,
  upper-right pin, last edit date, and bottom formatting, colour, scheduling,
  drawing, image, archive, more, undo/redo and Close controls. Short notes size to
  content, long notes scroll. More contains Open original, Copy text and the source
  path. Click outside/Escape closes. Mobile uses a full-height editor sheet, a horizontally scrollable tools row
  and a separate Close row. Search and tag filtering share their own row.
- **Formatting:** bold, italic, underline and inline code use supported RemoNook
  marks. Draft ranges survive typing and are mapped to individual children when
  a checklist is inserted. Existing notes use the real outline editor and its
  mutation/history path. No branch is flattened into a replacement text field.
- **Scheduling:** the calendar icon opens the existing bullet-date control, so
  dates remain attached to the original note. It is labelled Schedule note.
  The reference's collaborator action is not shown as a nonfunctional button:
  RemoNook's account sync does not grant shared editing to other people.

The board keeps its existing search, tags and Archive section in a subdued row.
Its visual treatment uses the active application theme, including dark mode,
rather than imposing a white canvas across all themes. Cards remain live sources,
not copies. Archive/unpin preserve note content; new captures belong to Inbox.

## Data and verification

No sync protocol or backend deployment is needed. Existing per-card metadata
stores presentation; newly inserted body formatting uses ordinary bullet marks.
Device-local drafts also retain pin/colour/formatting choices. Selected files stay
in memory, with previews and explicit removal; the normal attachment pipeline
validates and durably saves them. Failed or changed retries keep the earlier note
and the draft, and never overwrite either version silently.

Domain/UI tests cover formatting through text changes and checklist prefixes,
retry identity, source preservation, local undo/redo, item splitting, multiline
paste and empty-item deletion. Browser acceptance covers desktop/light and
phone/dark, original edits, formatting, scheduling, history reversal/restoration,
colours, keyboard order, archive, recovered drafts, image capture and file removal.
Physical phone keyboard behavior is not claimed from browser emulation.

Screenshots use synthetic notes and a locally generated notebook sketch:

- [Board](pinboard-reference/desktop-light.png)
- [Expanded capture](pinboard-reference/desktop-composer.png)
- [Note overlay](pinboard-reference/desktop-editor.png)
- [Phone board](pinboard-reference/phone-dark.png)
- [Phone capture](pinboard-reference/phone-composer.png)
- [Phone editor](pinboard-reference/phone-editor.png)
