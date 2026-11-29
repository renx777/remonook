import { useSyncExternalStore } from 'react';
import { resolveWorkspaceTheme, workspaceThemes } from './workspace-themes';

const query = '(prefers-color-scheme: dark)';
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener?.('change', notify);
  return () => media.removeEventListener?.('change', notify);
}
export function useSystemDark() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export function WorkspaceThemePicker({ value, systemDark, disabled, onChange }: {
  value?: string; systemDark: boolean; disabled: boolean; onChange: (value: string) => void;
}) {
  const options = [{ id: 'System', name: 'Follow device', mode: 'Auto' }, ...workspaceThemes];
  const selected = options.some(option => option.id === value) ? value : 'System';
  return <fieldset className="workspace-theme-picker" disabled={disabled}>
    <legend>Workspace theme</legend>
    <div className="theme-choices">{options.map(({ id, name, mode }) =>
      <label key={id} className="theme-choice">
        <input type="radio" name="workspace-theme" value={id} checked={selected === id} onChange={() => onChange(id)} />
        <span className="theme-sample" data-theme={resolveWorkspaceTheme(id, systemDark)} aria-hidden="true">
          <i className="sample-nav" /><i className="sample-sheet" />
        </span>
        <span className="theme-caption"><strong>{name}</strong><small>{mode}</small></span>
      </label>
    )}</div>
  </fieldset>;
}
