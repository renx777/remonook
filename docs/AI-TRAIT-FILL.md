# AI fill for Traits

In a `#views` collection, open **Properties → Fill with AI**. AI suggests values for empty columns, such as
Director, Year, Author, Genre or Platforms, for every item. You review each change before anything is
saved, and one Undo removes the whole run.

## How it works
1. **Fields:** choose them from the collection's shown columns, its recipe (book, movie, game…) and the
   Traits its items use. Supertag fields bring their type and options. Otherwise a column whose values are
   all numbers or dates is treated that way.
2. **Never filled:** your own fields (Rating, Status, Watched/Listened/progress, Due, Owner, Notes,
   Priority, dates added or finished), and links, covers, IDs and provider ratings, which AI would have to
   invent. The Worker drops these fields too.
3. **Items:** those with at least one empty chosen field, up to 100 per run, 10 per request. Turn on
   **Also suggest replacements…** to include filled values.
4. **What is sent per item:** the title, its filled (non-personal) Traits and up to 600 characters of its
   own notes. Items are numbered 1–10, so a reply can't reach other notes.
5. **Checks on each value:** it must belong to a known item and field and have the right type (number,
   `YYYY-MM-DD` date, true/false, one of a select's options). Text can't be a link, and "unknown"-style
   answers are dropped. The AI is told to leave out anything it isn't sure of.
6. **Review:** each change shows as field, before, after, and has its own checkbox; there is also a checkbox
   per item. Applying uses `applyMoviePlans`, the same one change lookups use, which refuses a note whose
   title or value changed during the review.

## Who answers
- **With your own Gemini key** (Settings → AI apps): requests go from the device to Gemini. If Gemini is
  busy or out of allowance, RemoNook AI takes over, which needs you to be signed in.
- **Otherwise:** `POST /ai/traits` on RemoNook's Worker (Gemma 4, JSON mode):
  - 1,500 neurons per account per day, settled to actual use (about 20 or more requests);
  - `/ai/status` reports `traitsAvailable`;
  - nothing is stored.

## Code
- **`src/trait-fill-contract.mjs`:** limits, the field rules, `validateFillRequest`, `traitFillPrompt` and
  `validateTraitFill`. Both the Worker and the app use it.
- **`src/trait-fill.mjs`:** `fillableFields`, `fillItem`, `fillCandidates` and `planFill`.
- **`src/TraitFill.tsx`:** the dialog. The button is in `src/BulletCollection.tsx` (Properties panel).
- **`cloud/ai.mjs`:** `fillTraits`. **`src/gemini.mjs`:** `geminiTraits`.
- **Tests:** `tests/trait-fill.test.mjs` and `scripts/e2e-meeting-traits.mjs`.
