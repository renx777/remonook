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

export function WorkspaceThemePicker({ value, systemDark, disabled, onChange, accent, custom }: {
  value?: string; systemDark: boolean; disabled: boolean; onChange: (value: string) => void;
  accent?:string; custom?:string;
}) {
  const selected = workspaceThemes.some(option => option.id === value) ? value : 'System';
  const automatic = workspaceThemes.find(t=>t.id===resolveWorkspaceTheme('System',systemDark))!;
  return <fieldset className="workspace-theme-picker" disabled={disabled}>
    <legend>Workspace theme</legend>
    <label className="theme-automatic">
      <input type="radio" name="workspace-theme" value="System" checked={selected==='System'} onChange={()=>onChange('System')}/>
      Follow device <small>Now · {automatic.name}</small>
    </label>
    {(['light','dark'] as const).map(mode=><div key={mode} className="theme-group">
      <div className="theme-group-title">{mode==='light'?'Light':'Dark'}</div>
      <div className="theme-choices">{workspaceThemes.filter(t=>t.mode===mode).map(({id,name})=>
        <label key={id} className="theme-choice">
          <input type="radio" name="workspace-theme" value={id} checked={selected === id} onChange={() => onChange(id)} />
          <span className="theme-sample" data-theme={id} aria-hidden="true"
            style={{'--sample-accent':resolveWorkspaceAccent(accent,id,custom)||'var(--writing)'} as React.CSSProperties}>
            <i className="sample-nav" /><span className="sample-sheet">Aa<i/></span>
          </span>
          <span className="theme-caption"><strong>{name}</strong></span>
        </label>
      )}</div>
    </div>)}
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
        <input type="radio" name="workspace-accent" value={id} checked={selected === id} onChange={() => id === 'custom' ? pick(isHex(draft)?draft:isHex(custom)?custom!:'#3f7fbf') : onChange(id)}/>
        <span className="accent-swatch" aria-hidden="true" style={{backgroundColor: id === 'custom' ? resolveWorkspaceAccent('custom', theme, draft) : resolveWorkspaceAccent(id, theme)}}/>
        <span>{name}</span>
      </label>)}</div>
    {onCustom && selected === 'custom' && <div className="custom-accent">
      <input type="color" aria-label="Custom accent colour" value={isHex(draft) ? draft : '#3f7fbf'} onChange={event => pick(event.target.value)}/>
      <input type="text" aria-label="Custom accent hex" value={draft} aria-invalid={!isHex(draft)} maxLength={7} spellCheck={false} onChange={event => { const v = event.target.value.trim(); setDraft(v.startsWith('#') ? v : '#' + v); if (isHex(v.startsWith('#') ? v : '#' + v)) pick(v.startsWith('#') ? v : '#' + v); }}/>
      <span className="custom-accent-preview">Preview</span>
      <small role="status">{!isHex(draft) ? 'Enter six hex digits, for example #3f7fbf.' : adjusted ? 'Adjusted for readability in this theme.' : 'Reads well in this theme.'}</small>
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
