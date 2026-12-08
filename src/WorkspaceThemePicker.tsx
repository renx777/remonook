import { useSyncExternalStore } from 'react';
import { resolveWorkspaceTheme, workspaceThemes, workspaceAccents, resolveWorkspaceAccent } from './workspace-themes';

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

export function WorkspaceAccentPicker({ value, theme, disabled, onChange }: {
  value?: string; theme: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const options = [{id: 'theme', name: 'Theme default'}, ...workspaceAccents];
  const selected = options.some(option => option.id === value) ? value : 'theme';
  return <fieldset className="workspace-accent-picker" disabled={disabled}>
    <legend>Accent color</legend>
    <div className="accent-choices">{options.map(({id, name}) =>
      <label key={id} className="accent-choice">
        <input type="radio" name="workspace-accent" value={id} checked={selected === id} onChange={() => onChange(id)}/>
        <span className="accent-swatch" aria-hidden="true" style={{backgroundColor: resolveWorkspaceAccent(id, theme)}}/>
        <span>{name}</span>
      </label>)}</div>
  </fieldset>;
}
