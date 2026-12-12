# Pinboard

Pin an existing bullet and its children to revisit them as a card. [Storage and behavior](../../PINBOARD.md) · [Design reference](../../PINBOARD-REFERENCE.md).

Main history includes [boards, undo and folded checklists](https://github.com/renx777/remonook/commit/64b6790) and [reminders, filters and voice actions](https://github.com/renx777/remonook/commit/7c833ac). The staged Dashboard links back to pinned content.

Test editing the same note from a card and the outline, undoing a checklist change, filtering a board and removing a pin without deleting its source. See scripts/e2e-pinboard.mjs. Check mobile swipe behavior separately.
