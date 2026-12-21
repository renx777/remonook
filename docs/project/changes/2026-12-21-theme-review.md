# 2026-12-21-theme-review

## Scope
Review of the 15 workspace themes on `integration/pages-theme-fonts-widgets` (`d942e4b`, PR 240) and fixes for what the review found. Web only, on branch `claude/project-thread-50ibgm`. No deployment, no change to stored data shape beyond two optional appearance keys.

## Cases
- Study grade buttons (Again, Hard, Good, Easy) used light-theme colours only in Daybook and Botanical Press. The four newer light themes (Classic Light, Sepia Paper, Solarized Light, Frost) fell back to the pale dark-theme colours: 2.4–3.1:1 on the button surface. Some dark themes were also under 4.5:1 (Again on Observatory 3.76:1).
- Sepia Paper's darker page put the shared deadline and done colours under 4.5:1 (3.65:1 on its sidebar, 4.24:1 on its page).
- The browser bar (`theme-color`), page edge and overscroll area stayed light (`#fafaf8`) in every theme, and dark themes flashed white while the app loaded.
- Follow device could only switch between Daybook and Night Desk, so anyone who preferred another pair had to pick by hand twice a day.

## Decision
- Grade colours key on `data-mode` instead of a list of theme IDs, so new themes need no extra rules. The dark steps are slightly lighter (`#d78e88`, `#bb9e62`, `#7aac95`; Easy unchanged) so every grade reads at 4.5:1 on every theme's page and panel.
- Sepia Paper gets one darker step of deadline, done and reminder ink, scoped to that theme in `workspace-themes.css`. Shared design tokens are unchanged.
- `useThemeChrome` (in `WorkspaceThemePicker.tsx`) sets the page background, `color-scheme` and `theme-color` to the theme in use, and saves a small `remonook-theme-paint` hint (colour and mode only) to localStorage. A short inline script in `index.html` paints that colour before the app bundle loads. The hook runs before the app's loading return, so hook order is stable.
- Follow device can pair any light theme with any dark theme (stored as `themeLight` and `themeDark` in appearance preferences). With Follow device selected, two selects appear under it and the tiles show which theme is in use and which is paired. A pair entry for the wrong mode or an unknown ID falls back to Daybook / Night Desk, which is also what older clients show.

## Verification
- `npm test`: 1142/1142 passed (after `npm run build`; an earlier run before the build had only dist-dependent failures). New tests: Follow device pairing and fallbacks (`tests/appearance.test.mjs`); grade contrast across all 15 themes and Sepia status inks (`tests/workspace-theme-contrast.test.mjs`).
- The first full run caught a "Rendered more hooks" error because the hook sat after the loading return; moved it above and re-ran.
- `npm run build`: passed.
- `scripts/e2e-appearance.mjs` against local `dist`: passed on desktop light and phone dark. It now also checks `theme-color` and the page edge for Ink Black, Follow device with Sepia Paper / Tokyo Night, the In use / Paired markers, the early paint hint after reload, and the browser bar after reload.
- Screenshots of the Follow device pair checked on desktop and phone.
- Untested: native shells (Android status bar, Windows, macOS, iPad) and staging.

## Follow-up
- Native shells may want the status bar to follow `theme-color` too.
- The desktop Quick capture window and the signed-out account screen still follow the device's light/dark setting, not the workspace theme.
- Tag colours are used as tints, so they were not changed; yellow and gray are under 3:1 as text on light themes if they are ever used for text.

## Dashboard
Pending — no test-account connector in this cloud session. Mirror this ID under RemoNook Development → Change log at the next authorized session.
