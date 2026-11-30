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
