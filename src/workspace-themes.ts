import { isHex, readableAccent } from './color-contrast';
// IDs are persisted in appearance preferences and shared with older clients.
export const workspaceThemes = [
  { id: 'Light', name: 'Daybook', mode: 'light', bg: '#faf8f2' },
  { id: 'Catppuccin Latte', name: 'Botanical Press', mode: 'light', bg: '#f4f7f0' },
  { id: 'Classic Light', name: 'Classic Light', mode: 'light', bg: '#fffefc' },
  { id: 'Sepia', name: 'Sepia Paper', mode: 'light', bg: '#f4ebd9' },
  { id: 'Solarized Light', name: 'Solarized Light', mode: 'light', bg: '#fdf6e3' },
  { id: 'Frost', name: 'Frost', mode: 'light', bg: '#f2f6fa' },
  { id: 'Dark', name: 'Night Desk', mode: 'dark', bg: '#17191d' },
  { id: 'Nord', name: 'Observatory', mode: 'dark', bg: '#1d2933' },
  { id: 'Gruvbox', name: 'Reading Room', mode: 'dark', bg: '#28231f' },
  { id: 'Dracula', name: 'After Hours', mode: 'dark', bg: '#211e2a' },
  { id: 'Catppuccin Mocha', name: 'Moon Garden', mode: 'dark', bg: '#24252c' },
  { id: 'Classic Dark', name: 'Classic Dark', mode: 'dark', bg: '#141414' },
  { id: 'Solarized Dark', name: 'Solarized Dark', mode: 'dark', bg: '#002b36' },
  { id: 'Tokyo Night', name: 'Tokyo Night', mode: 'dark', bg: '#1a1b26' },
  { id: 'OLED', name: 'Ink Black', mode: 'dark', bg: '#09090b' },
] as const;

/**
 * The theme to draw. A stored theme ID wins; anything else ("System", missing, or an ID this client does not know)
 * follows the device, using the owner's chosen light and dark themes when they are valid for that mode.
 */
export function resolveWorkspaceTheme(value: string | null | undefined, systemDark: boolean, lightTheme?: string | null, darkTheme?: string | null) {
  const fixed = workspaceThemes.find(theme => theme.id === value);
  if (fixed) return fixed.id;
  const mode = systemDark ? 'dark' : 'light', wanted = systemDark ? darkTheme : lightTheme;
  return workspaceThemes.find(theme => theme.id === wanted && theme.mode === mode)?.id ?? (systemDark ? 'Dark' : 'Light');
}

/** The page colour for a theme ID, used for the browser bar and the page edge outside the app. */
export const themeBackground = (theme: string) => workspaceThemes.find(option => option.id === theme)?.bg ?? '#faf8f2';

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
    const bg = workspaceThemes.some(option => option.id === theme) ? themeBackground(theme) : mode === 'dark' ? '#17191d' : '#faf8f2';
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
  {name: 'Sans', group: 'Sans-serif', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'},
  {name: 'Rounded', group: 'Sans-serif', family: 'ui-rounded, system-ui, sans-serif'},
  {name: 'Carlito', group: 'Sans-serif', family: '"Carlito", Calibri, "Segoe UI", system-ui, sans-serif'},
  {name: 'Inter', group: 'Sans-serif', family: '"Inter Variable", Inter, system-ui, sans-serif'},
  {name: 'IBM Plex Sans', group: 'Sans-serif', family: '"IBM Plex Sans Variable", "IBM Plex Sans", system-ui, sans-serif'},
  {name: 'Source Sans 3', group: 'Sans-serif', family: '"Source Sans 3 Variable", "Source Sans 3", system-ui, sans-serif'},
  {name: 'Atkinson Hyperlegible Next', group: 'Sans-serif', family: '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif'},
  {name: 'Serif', group: 'Serif', family: 'Georgia, serif'},
  {name: 'Literata', group: 'Serif', family: '"Literata Variable", Georgia, serif'},
  {name: 'Newsreader', group: 'Serif', family: '"Newsreader Variable", Georgia, serif'},
  {name: 'Source Serif 4', group: 'Serif', family: '"Source Serif 4 Variable", Georgia, serif'},
  {name: 'EB Garamond', group: 'Serif', family: '"EB Garamond Variable", "EB Garamond", Georgia, serif'},
  {name: 'Lora', group: 'Serif', family: '"Lora Variable", Lora, Georgia, serif'},
  {name: 'iA Writer Quattro', group: 'Writing & Mono', family: '"iA Writer Quattro", "IBM Plex Sans Variable", system-ui, sans-serif'},
  {name: 'JetBrains Mono', group: 'Writing & Mono', family: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace'},
  {name: 'Mono', group: 'Writing & Mono', family: 'ui-monospace, monospace'},
] as const;

export function resolveReadingFont(value: unknown) {
  return readingFonts.find(font => font.name === value) ?? readingFonts[0];
}
