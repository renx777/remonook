# Connected Projects

Observe agent coordination from a GitHub repository or the private Agent desk next to your notes. Read-only. [Slice 0 design](../../orchestration/README.md) · [Slice 1 scope](../../orchestration/SLICE-1-SCOPE.md).

**Status:** preview in staging and local builds only, under **Settings → Integrations → Connected Projects**. Slice 2 reads the Agent desk from the signed-in account's own notes (read-only, task state only) and keeps the synthetic examples. It makes no network requests and stores only a device-local desk choice. Production builds don't include the panel's code.

**Code:**

- `src/connected/` holds the pure model, the reducer and the adapters: generic GitHub, REMONOOK/1, RN2, and a HARNESS/1 placeholder.
- `src/connected/sources/desk-outline.mjs` finds and replays the live desk (Slice 2).
- `src/ConnectedProjects.tsx` is the panel.
- REMONOOK/1 and RN2 reuse `harness/protocol.mjs` and `harness/desk.mjs` unchanged.

**Test** with `node --test tests/connected-*.test.mjs`. Before going further, check that refresh never overwrites personal notes, that two accounts stay isolated, and that warnings stay honest when data is partial or stale.

**Owner decisions** are listed in the [Slice 0 index](../../orchestration/README.md#founder-decisions). RN2 is the first live source (F2). PKM surfaces come in a later slice (F12). [Slice 2](../../orchestration/SLICE-2-SCOPE.md), the live desk, targets staging (F13).
