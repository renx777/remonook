# Supertags

Implementation contract (web staging first): ordinary tags remain ordinary. A
supertag adds reusable typed fields, defaults, text templates, explicit
inheritance, saved queries and user-invoked local actions. Field values remain
ordinary Traits bullets. Neither `#views` nor a new note type is added implicitly.

## Storage and edit safety

`web.supertags` version 1 contains keyed tag and field definitions. Each definition
has append-only revisions with per-setting patches; unrelated concurrent changes
merge. IDs, not display names, connect fields, parents and actions. Invalid or
unknown definitions are ignored by the feature, never removed from the workspace.
Tag removal and schema changes preserve note content. Existing legacy NookTraits
and noteProperties stores are not migrated or overwritten.

Initial tag identities and starter-field identities are deterministic, so
installing the same starter on two offline devices creates one definition.
Renames retain identity; recreating an old name allocates a new deterministic
generation rather than taking over the renamed definition.

Trait rows carry `traitFieldId`; generated bullets carry an immutable
`supertagSeed` version-one creation record. Deterministic generated IDs and frozen
Yjs initial updates prevent duplicate initial text on offline simultaneous
application. Subsequent edits use ordinary rich-text operations. Source bullet
receipts record completed applications as JSON strings, compatible with the
backup's primitive table cells. Application only adds missing content,
never rewrites an existing value. Mirrors resolve to their canonical source.

A tagged shelf shares its field definitions with direct child notes by default.
For example, tag MovieShelf with `#Movie` and add Interstellar underneath.
New and moved entries receive editable Traits bullets. Entries already on a shelf
show the inherited fields immediately and store a bullet when a value is entered.
Their titles stay intact. Grandchildren do not inherit through an untagged child.
An explicit default child tag takes precedence. Disable **Share traits with
direct children** in a definition to use it only on tagged notes. The tag
collection includes inherited entries. **Exact tag only** lists explicitly tagged
notes. Moving an entry or changing the setting preserves stored trait values.

On explicitly tagged notes, empty optional fields appear under **Add trait**. Defaults
and templates initialize on application. Changing a definition changes available
fields immediately, but filling old notes requires the explicit, undoable
"Apply missing structure" action. Untagging retains fields and template children.
Removing a generated child does not recreate it on sync/reload. Defaults never
overwrite a deliberately cleared value.

Definitions are resolved deterministically. Children override inherited field
settings; earlier parents win between parents. Multiple tags share identical
field IDs and retain distinct fields with the same label. Explicit parent links
define inheritance; slash-separated tag names do not. New cycles are rejected;
concurrent cycles are ignored while resolving, without deleting stored revisions.

## Release and acceptance

The feature is opt-in from Settings → Supertags on web staging/development.
Application, typed editors, tag pages and explicit actions share one domain
service, including existing MCP mutation entrypoints. Existing sync v3 buckets,
durable outbox, acknowledgements, backups and undo remain in use. No snapshot
replacement, conflict-choice UI or production/native release is authorized here.

Acceptance covers Movie/Book/Project/Person/Meeting examples; offline concurrent
application and edits; schema changes; raw invalid text; mirrors; nested templates;
undo/redo; reference deletion; account isolation; import/export; old-client
preservation; keyboard/IME, mobile and themes. Calculations, rollups, external
API actions, arbitrary scripts and background event automation are deferred.

## Try it

1. Open **Settings → Supertags**, enable the staging preview and choose **Movie**.
   Nothing is installed until you choose a starter or create a definition.
2. Configure fields and defaults. Expand Status to edit its options; reuse an
   existing field when two tags should share its meaning.
3. Type `Inception #movie` in any ordinary note and leave the bullet. Status starts
   as Watchlist. Director, Year, Rating and Cover are available without creating
   empty bullets. Paste an image URL into Cover to use it in a grid.
4. Click the tag or **Open collection** in its configuration. Choose Table or Grid,
   sort/filter/group, and save a named view such as Watchlist. All edits affect
   the original notes; mirrors appear once.
5. The heading's eye hides typed controls and the original Traits branch on that
   device. The data still exists and remains available to search and collections.
6. Add template content, then use **Bulk actions → Apply missing structure** to
   fill older notes after reviewing the affected count. Existing values and
   children remain. The operation is undoable.

**Templates:** two spaces indent a child. `{{title}}`, `{{date}}` and `{{time}}`
are supported; date/time use the source note's creation time when available, so
offline devices agree. Defaults support current date/time, creation date and a
selected parent field. These initialize once, rather than overwrite live values.

**Actions:** set a field, apply a supertag, add template children or open a note
reference. They run on click. Template-child actions are idempotent per note and
action: repeated clicks do not add duplicate sections. Bulk actions require an
explicit preview confirmation; reference-opening actions are single-note only.

**Bounds:** up to 64 fields, eight parents and 20 actions per tag; templates up to
300 bullets/64 KB. One application/action accepts up to 500 selected notes and
rejects generated content over 2,000 rows/256 KB before saving. Field edits accept
8,000 characters; bulk field replacements are capped at 64 KB of combined value text. These prevent unsafe sync batches; raw existing values are not
truncated. Formula fields and relationship rollups remain deferred.

**Portability:** full backups retain definitions, field identities, receipts and
creation records. Portable ZIPs retain definitions and ordinary Trait values but
give notes new IDs and remove source creation seeds. Destination definitions are
preserved; a differently identified imported tag with the same name gets an
`-imported-N` name. Plain Markdown/OPML keep readable tags and Traits, without a
typed-schema guarantee.

**Native:** this release does not build native installers. The preview UI is
hidden in production builds. Existing clients continue to see ordinary tags and
Traits, and preserve unfamiliar metadata through the current sync protocol.

## Screenshots

| Desktop, light | Phone, dark |
| --- | --- |
| [Configuration](supertags/desktop-light-config.png) | [Configuration](supertags/phone-dark-config.png) |
| [Table](supertags/desktop-light-table.png) | [Table](supertags/phone-dark-table.png) |
| [Outline](supertags/desktop-light-outline.png) | [Outline](supertags/phone-dark-outline.png) |

Images use isolated guest examples, not an owner's signed-in notes. Hosted
acceptance passes in the release workflow; physical device testing is separate.
