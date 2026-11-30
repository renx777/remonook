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

Trait rows carry `traitFieldId`; generated bullets carry an immutable
`supertagSeed` version-one creation record. Deterministic generated IDs and frozen
Yjs initial updates prevent duplicate initial text on offline simultaneous
application. Subsequent edits use ordinary rich-text operations. Source bullet
receipts record completed applications. Application only adds missing content,
never rewrites an existing value. Mirrors resolve to their canonical source.

Empty schema fields are projected by the UI without creating bullets. Defaults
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
