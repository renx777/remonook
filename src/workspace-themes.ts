import { isHex, readableAccent } from './color-contrast';
// IDs are persisted in appearance preferences and shared with older clients.
export const workspaceThemes = [
  { id: 'Light', name: 'Daybook', mode: 'light', bg: '#faf8f2' },
  { id: 'Catppuccin Latte', name: 'Botanical Press', mode: 'light', bg: '#f4f7f0' },
  { id: 'Dark', name: 'Night Desk', mode: 'dark', bg: '#17191d' },
  { id: 'Nord', name: 'Observatory', mode: 'dark', bg: '#1d2933' },
  { id: 'Gruvbox', name: 'Reading Room', mode: 'dark', bg: '#28231f' },
  { id: 'Dracula', name: 'After Hours', mode: 'dark', bg: '#211e2a' },
  { id: 'Catppuccin Mocha', name: 'Moon Garden', mode: 'dark', bg: '#24252c' },
  { id: 'Classic Light', name: 'Classic Light', mode: 'light', bg: '#fffefc' },
  { id: 'Classic Dark', name: 'Classic Dark', mode: 'dark', bg: '#141414' },
] as const;

export function resolveWorkspaceTheme(value: string | null | undefined, systemDark: boolean) {
  return workspaceThemes.find(theme => theme.id === value)?.id ?? (systemDark ? 'Dark' : 'Light');
}

export const workspaceAccents = [
  {id: 'neutral', name: 'Neutral', light: '#505050', dark: '#d2d2d2'},
  {id: 'blue', name: 'Blue', light: '#23678e', dark: '#8ebce8'},
  {id: 'violet', name: 'Violet', light: '#6250a4', dark: '#b9a4ed'},
  {id: 'rose', name: 'Rose', light: '#983e66', dark: '#e7a1be'},
  {id: 'amber', name: 'Amber', light: '#895700', dark: '#e8bb71'},
  {id: 'teal', name: 'Teal', light: '#246f63', dark: '#83cabb'},
] as const;

export const themeMode = (theme: string) => workspaceThemes.find(option => option.id === theme)?.mode ?? 'light';

/**
 * The accent colour for a theme. 'custom' uses the owner's colour, made readable against that theme's page
 * (see color-contrast.ts); presets have hand-picked light and dark steps; anything else means "theme default".
 */
export function resolveWorkspaceAccent(value: string | null | undefined, theme: string, custom?: string | null) {
  const mode = themeMode(theme);
  if (value === 'custom' && isHex(custom)) {
    const bg = workspaceThemes.find(option => option.id === theme)?.bg ?? (mode === 'dark' ? '#17191d' : '#faf8f2');
    return readableAccent(custom, bg, mode).color;
  }
  const choice = workspaceAccents.find(accent => accent.id === value);
  return choice?.[mode];
}
export function customAccentAdjusted(theme: string, custom?: string | null) {
  if (!isHex(custom)) return false;
  const mode = themeMode(theme), bg = workspaceThemes.find(option => option.id === theme)?.bg ?? '#faf8f2';
  return readableAccent(custom, bg, mode).adjusted;
}


// Keep the original preference IDs for existing workspaces.
export const readingFonts = [
  {name: 'Sans', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'},
  {name: 'Rounded', family: 'ui-rounded, system-ui, sans-serif'},
  {name: 'Atkinson Hyperlegible Next', family: '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif'},
  {name: 'Serif', family: 'Georgia, serif'},
  {name: 'Literata', family: '"Literata Variable", Georgia, serif'},
  {name: 'Newsreader', family: '"Newsreader Variable", Georgia, serif'},
  {name: 'Source Serif 4', family: '"Source Serif 4 Variable", Georgia, serif'},
  {name: 'Mono', family: 'ui-monospace, monospace'},
];

export function resolveReadingFont(value: unknown) {
  return readingFonts.find(font => font.name === value) ?? readingFonts[0];
}
