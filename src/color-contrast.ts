// Colour helpers for the custom accent (docs/DESIGN.md → Theming). WCAG 2 relative luminance and contrast.
// readableAccent keeps the chosen hue and steps it toward black (light themes) or white (dark themes) until the
// accent reads at 4.5:1 against the page, so accent text and accent buttons (ink = page colour) stay legible.

export const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c: number[]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Mixes `hex` toward `target` by t (0–1). */
export function mix(hex: string, target: string, t: number) {
  const a = rgb(hex), b = rgb(target);
  return toHex(a.map((v, i) => v + (b[i] - v) * t));
}

/**
 * The chosen colour, adjusted only as much as needed to reach `min` contrast against the page background:
 * darker on light pages, lighter on dark pages. `adjusted` says whether it changed.
 */
export function readableAccent(hex: string, background: string, mode: 'light' | 'dark', min = 4.5) {
  if (!isHex(hex) || !isHex(background)) return { color: hex, adjusted: false };
  if (contrast(hex, background) >= min) return { color: hex.toLowerCase(), adjusted: false };
  const target = mode === 'dark' ? '#ffffff' : '#000000';
  for (let step = 1; step <= 100; step++) {
    const next = mix(hex, target, step / 100);
    if (contrast(next, background) >= min) return { color: next, adjusted: true };
  }
  return { color: target, adjusted: true };
}
