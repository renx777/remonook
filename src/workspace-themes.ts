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
