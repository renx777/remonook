import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/workspace-themes.css', import.meta.url), 'utf8');
function luminance(hex) {
  const [r, g, b] = hex.match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('workspace themes keep small text and section actions legible on all three surfaces', () => {
  const palettes = [...css.matchAll(/:is\(\.app, \.theme-sample\)\[data-theme="([^"]+)"\] \{([^}]+)\}/g)];
  assert.ok(palettes.length >= 7);
  for (const [, name, rules] of palettes) {
    const values = Object.fromEntries([...rules.matchAll(/--(\w+): #([a-f\d]{6});/g)].map(([, role, hex]) => [role, luminance(hex)]));
    for (const ink of ['text', 'muted', 'writing', 'planning', 'recall', 'archive']) {
      for (const surface of ['bg', 'panel', 'sidebar']) {
        const ratio = (Math.max(values[ink], values[surface]) + .05) / (Math.min(values[ink], values[surface]) + .05);
        assert.ok(ratio >= 4.5, name + ' ' + ink + ' on ' + surface + ' contrast ' + ratio.toFixed(2));
      }
    }
  }
});

const palette = name => Object.fromEntries([...css.match(new RegExp(':is\\(\\.app, \\.theme-sample\\)\\[data-theme="' + name + '"\\] \\{([^}]+)\\}'))[1].matchAll(/--(\w+): #([a-f\d]{6});/g)].map(([, role, hex]) => [role, hex]));
const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)]; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const lightThemes = ['Light', 'Catppuccin Latte', 'Classic Light', 'Sepia', 'Solarized Light', 'Frost'];
const darkThemes = ['Dark', 'Nord', 'Gruvbox', 'Dracula', 'Catppuccin Mocha', 'Classic Dark', 'Solarized Dark', 'Tokyo Night', 'OLED'];

test('Study grade buttons stay readable in every light and dark theme', () => {
  const study = readFileSync(new URL('../src/study.css', import.meta.url), 'utf8');
  for (const grade of ['again', 'hard', 'good', 'easy']) {
    const dark = study.match(new RegExp('^\\.grade-' + grade + ' \\{ color: #([a-f\\d]{6}); \\}', 'm'))[1];
    const light = study.match(new RegExp('^\\.app\\[data-mode="light"\\] \\.grade-' + grade + ' \\{ color: #([a-f\\d]{6}); \\}', 'm'))[1];
    for (const [themes, ink] of [[lightThemes, light], [darkThemes, dark]])
      for (const name of themes) for (const surface of ['bg', 'panel']) {
        const value = ratio(ink, palette(name)[surface]);
        assert.ok(value >= 4.5, grade + ' on ' + name + ' ' + surface + ' contrast ' + value.toFixed(2));
      }
  }
});

test('Sepia keeps deadline, done and reminder colours readable on all its surfaces', () => {
  const sepia = palette('Sepia'), inks = Object.fromEntries([...css.match(/\.app\[data-theme="Sepia"\] \{([^}]+)\}/)[1].matchAll(/--(\w+): #([a-f\d]{6});/g)].map(([, role, hex]) => [role, hex]));
  for (const role of ['deadline', 'done', 'reminder']) for (const surface of ['bg', 'panel', 'sidebar'])
    assert.ok(ratio(inks[role], sepia[surface]) >= 4.5, role + ' on Sepia ' + surface);
});
