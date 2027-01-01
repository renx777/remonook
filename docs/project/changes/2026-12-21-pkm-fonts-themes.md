# 2026-12-21-pkm-fonts-themes

## Scope
Appearance fonts and workspace themes on `feature/pkm-fonts-themes` from `origin/main` (`c498a59`). No PR opened yet. Local changes only; no deployment.

## Cases
RemoNook had 8 reading fonts (4 bundled variable fonts) and 9 themes (3 light, 6 dark). It lacked Carlito (explicitly requested, metric-compatible with Calibri), core PKM writing/UI/code faces (Inter, IBM Plex Sans, Source Sans 3, iA Writer Quattro, EB Garamond, Lora, JetBrains Mono), and essential PKM themes — especially light-mode variety (Sepia Paper, Solarized Light, Frost) and widely loved dark palettes (Solarized Dark, Tokyo Night, Ink Black OLED).

## Decision
- Added eight SIL OFL 1.1 bundled fonts offline (`@fontsource/carlito` with latin + latin-ext woff2 only, `@fontsource/ia-writer-quattro` woff2 only, and variable `@fontsource-variable/*` packages for Inter, IBM Plex Sans, Source Sans 3, EB Garamond, Lora, and JetBrains Mono). Updated `public/reading-fonts-LICENSE.txt` with all license notices.
- Grouped the Reading font `<select>` in `src/main.tsx` into `Sans-serif`, `Serif`, and `Writing & Mono` optgroups. Kept every existing font ID intact.
- Updated `--title-font` for `data-headings="sans"` and sans-title themes (`Nord`, `Dark`, `Tokyo Night`) to use bundled `"Inter Variable"`.
- Added six themes (`Sepia` / Sepia Paper, `Solarized Light`, `Frost`, `Solarized Dark`, `Tokyo Night`, `OLED` / Ink Black) in `src/workspace-themes.ts` and `src/workspace-themes.css`, ordered as 6 light followed by 9 dark so 3-column pickers (including PR 237) render cleanly with zero orphan tiles. Every new theme was verified to pass WCAG AA contrast for text, muted ink, and all four area accents.
- Did not edit `src/WorkspaceThemePicker.tsx` to avoid overlapping PR 237 (`feature/pages-theme-polish`).

## Verification
- `node scripts/prepare-tests.mjs && node --test tests/appearance.test.mjs`: 4/4 passed (including 200 random custom-accent WCAG contrast & hue-preservation checks across all 15 themes, unique IDs, Carlito resolution). Adjusted Sepia Paper background from `#f2e7d3` to `#f4ebd9` after the strict `< 2°` hue-preservation check caught rounding drift on `#8aafa2`.
- `npm run build`: passed (`tsc --noEmit`, `vite build`, reader assets, offline shell `681e8940f6e2`). Verified zero duplicate `.woff` files for the added static fonts (Carlito and iA Writer Quattro emit `.woff2` only).
- `node scripts/e2e-appearance.mjs` (local `dist` served on `http://127.0.0.1:5199`, headless Google Chrome): passed on both desktop light (`1440×1000`) and phone dark (`390×844`), confirming all 12 bundled fonts load via `document.fonts.load`, all 15 themes apply `--bg`/`--panel` correctly on Dashboard, custom accent readability, area colours, density, ink buttons, Inter Variable sans headings, high contrast, no horizontal overflow, and persistence across reload.
- Visually inspected rendered screenshots of the 15-theme picker, Carlito reading preview, 6-theme Dashboard gallery, 12-font specimen sheet (including bold, italic, digits, `Café`, and `₹`), Notes in Sepia Paper + Carlito, Tokyo Night Dashboard, and phone OLED Dashboard.
- Untested: native builds (Android, Windows, macOS, iPad), staging deployment, and signed-in accounts.

## Follow-up
- Verify native rendering on Android, Windows, macOS, and iPad during the next staging pass.
- Note offline shell cache growth from additional `.woff2` assets; consider lazy-loading non-selected reading fonts if precache size becomes a concern.

## Dashboard
Pending — no authenticated test-account connector is available in this environment. At the next authorized session, mirror this ID under **RemoNook Development → Change log** with the final verification results.
