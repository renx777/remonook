# 2026-12-13-reading-themes

## Scope
Dashboard surfaces and reading font settings on feature/reading-themes from main 3387b6e.

## Cases
Classic Dark used the gray sidebar color behind darker widgets. Reading preferences had four generic stacks, with few distinctions on devices lacking a rounded face.

## Decision
Dashboard now uses the workspace background and panel widgets. The timer segments use the same base. Existing font IDs and default sizes remain valid. Four more reading choices use bundled variable fonts with their licenses. The Text section shows a sample at the selected size. Book and article readers retain their own controls.

## Verification
Local build and appearance and contrast tests passed. Desktop and phone-width Chromium checked all nine dashboard palettes, four bundled font loads, preference persistence and custom accent behavior. Reviewed Classic Dark screenshots.

## Follow-up
Check native font rendering during the next device pass. The added font assets increase the offline cache.

## Dashboard
Verified the dated summary under RemoNook Development → Change log.
