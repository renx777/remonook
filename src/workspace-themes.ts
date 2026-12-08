// IDs are persisted in appearance preferences and shared with older clients.
export const workspaceThemes = [
  { id: 'Light', name: 'Daybook', mode: 'light' },
  { id: 'Catppuccin Latte', name: 'Botanical Press', mode: 'light' },
  { id: 'Dark', name: 'Night Desk', mode: 'dark' },
  { id: 'Nord', name: 'Observatory', mode: 'dark' },
  { id: 'Gruvbox', name: 'Reading Room', mode: 'dark' },
  { id: 'Dracula', name: 'After Hours', mode: 'dark' },
  { id: 'Catppuccin Mocha', name: 'Moon Garden', mode: 'dark' },
  { id: 'Classic Light', name: 'Classic Light', mode: 'light' },
  { id: 'Classic Dark', name: 'Classic Dark', mode: 'dark' },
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

export function resolveWorkspaceAccent(value: string | null | undefined, theme: string) {
  const choice = workspaceAccents.find(accent => accent.id === value);
  const mode = workspaceThemes.find(option => option.id === theme)?.mode ?? 'light';
  return choice?.[mode];
}
