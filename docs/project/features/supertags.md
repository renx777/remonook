# Supertags and Traits

A MovieShelf tagged with a configured Movie supertag can supply fields to direct entries such as Interstellar. Edit Director or Year through ordinary Traits. The intent is to avoid repeated tagging and duplicate fixed form fields.

[Implementation 428a846](https://github.com/renx777/remonook/commit/428a846) is in the audited main history. [Supertag definitions](../../SUPERTAGS.md) hold schema and inheritance rules. [Traits](../../TRAITS.md) hold values. A normal tag remains usable on its own.

Test a new child, an existing child with a director, and a nested non-entry. Ensure existing values survive edits and reopening. Check scripts/e2e-supertags.mjs. Verify configuration and enabled state before diagnosing missing fields.
