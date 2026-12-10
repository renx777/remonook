import { useEffect, useState, useSyncExternalStore } from 'react';
import { resolveWorkspaceTheme, workspaceThemes, workspaceAccents, resolveWorkspaceAccent, customAccentAdjusted } from './workspace-themes';
import { isHex } from './color-contrast';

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

export function WorkspaceAccentPicker({ value, theme, custom, disabled, onChange, onCustom }: {
  value?: string; theme: string; custom?: string; disabled: boolean; onChange: (value: string) => void; onCustom?: (hex: string) => void;
}) {
  const options = [{id: 'theme', name: 'Theme default'}, ...workspaceAccents, ...(onCustom ? [{id: 'custom', name: 'Custom'}] : [])];
  const selected = options.some(option => option.id === value) ? value : 'theme';
  const [draft, setDraft] = useState(isHex(custom) ? custom! : '#3f7fbf');
  useEffect(() => { if (isHex(custom)) setDraft(custom!); }, [custom]);
  const pick = (hex: string) => { setDraft(hex); if (isHex(hex)) { onCustom?.(hex.toLowerCase()); if (value !== 'custom') onChange('custom'); } };
  const adjusted = selected === 'custom' && customAccentAdjusted(theme, draft);
  return <fieldset className="workspace-accent-picker" disabled={disabled}>
    <legend>Accent color</legend>
    <div className="accent-choices">{options.map(({id, name}) =>
      <label key={id} className="accent-choice">
        <input type="radio" name="workspace-accent" value={id} checked={selected === id} onChange={() => id === 'custom' ? pick(draft) : onChange(id)}/>
        <span className="accent-swatch" aria-hidden="true" style={{backgroundColor: id === 'custom' ? resolveWorkspaceAccent('custom', theme, draft) : resolveWorkspaceAccent(id, theme)}}/>
        <span>{name}</span>
      </label>)}</div>
    {onCustom && selected === 'custom' && <div className="custom-accent">
      <input type="color" aria-label="Custom accent colour" value={isHex(draft) ? draft : '#3f7fbf'} onChange={event => pick(event.target.value)}/>
      <input type="text" aria-label="Custom accent hex" value={draft} maxLength={7} spellCheck={false} onChange={event => { const v = event.target.value.trim(); setDraft(v.startsWith('#') ? v : '#' + v); if (isHex(v.startsWith('#') ? v : '#' + v)) pick(v.startsWith('#') ? v : '#' + v); }}/>
      <span className="custom-accent-preview">Preview</span>
      <small role="status">{adjusted ? 'Adjusted for readability in this theme.' : 'Reads well in this theme.'}</small>
    </div>}
    <small className="accent-hint">{selected === 'theme' ? 'Theme default uses each area\u2019s colour unless Area colours is off.' : 'This accent applies everywhere.'}</small>
  </fieldset>;
}

/** A labelled two- or three-way choice used by the Appearance options. */
export function AppearanceChoice({ name, label, hint, value, options, disabled, onChange }: {
  name: string; label: string; hint?: string; value: string; options: [string, string][]; disabled: boolean; onChange: (value: string) => void;
}) {
  return <div className="appearance-choice">
    <span><strong id={`${name}-label`}>{label}</strong>{hint && <small>{hint}</small>}</span>
    <div className="appearance-segment" role="radiogroup" aria-labelledby={`${name}-label`}>{options.map(([id, text]) =>
      <label key={id}><input type="radio" name={`appearance-${name}`} value={id} checked={value === id} disabled={disabled} onChange={() => onChange(id)}/>{text}</label>)}</div>
  </div>;
}
