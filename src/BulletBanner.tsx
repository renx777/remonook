import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';
import './bullet-banner.css';

const presets = new Map([
  [
    'Aurora',
    'radial-gradient(ellipse at 78% 0%,#a6f4bd,transparent 55%),linear-gradient(120deg,#112b41,#0b887e)',
  ],
  [
    'Dusk',
    'radial-gradient(ellipse at 90% 10%,#ffba92,transparent 60%),linear-gradient(130deg,#392551,#a7446b)',
  ],
  [
    'Ocean',
    'radial-gradient(ellipse at 15% 125%,#0b2857,transparent 72%),linear-gradient(115deg,#1957a3,#62d4e2)',
  ],
  [
    'Iris',
    'radial-gradient(ellipse at 94% 100%,#ec99fc,transparent 64%),linear-gradient(135deg,#25214e,#8064d6)',
  ],
  [
    'Grove',
    'radial-gradient(ellipse at 68% -20%,#cfda81,transparent 65%),linear-gradient(115deg,#153932,#488157)',
  ],
  ['Graphite', 'linear-gradient(115deg,#191b21,#545966 74%,#373b46)'],
]);
const colors = ['#27272a', '#365464', '#356250', '#614983', '#9c4353', '#ab612d', '#e6c381', '#eee8dc'];
const solid = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
function ink(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const n = parseInt(hex.slice(i, i + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000' : '#fff';
}
function useURL(blob?: Blob) {
  const [url, set] = useState('');
  useEffect(() => {
    if (!blob) {
      set('');
      return;
    }
    const next = URL.createObjectURL(blob);
    set(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
function Surface({ value, file, children }: { value: string; file?: Blob; children: ReactNode }) {
  const url = useURL(file);
  const flat = solid(value);
  const image = url ? 'url("' + url + '")' : presets.get(value) || presets.get('Graphite');
  return (
    <div
      className="bullet-banner"
      style={{
        background: flat
          ? value
          : 'linear-gradient(0deg,rgba(5,10,20,.72),rgba(5,10,20,.04)), ' + image + ' center / cover',
        color: flat ? ink(value) : '#fff',
      }}
    >
      {children}
    </div>
  );
}
export function Banner({
  value,
  assets,
  children,
}: {
  value?: string;
  assets: Map<string, Blob>;
  children: ReactNode;
}) {
  if (!value || typeof value !== 'string') return <>{children}</>;
  return (
    <Surface value={value} file={assets.get('media/' + value)}>
      {children}
    </Surface>
  );
}
export function BannerPicker({
  value,
  title,
  assets,
  disabled,
  save,
}: {
  value?: string;
  title: string;
  assets: Map<string, Blob>;
  disabled: boolean;
  save: (value: string, file?: File) => void;
}) {
  const [choice, setChoice] = useState(value || 'Aurora'),
    [file, setFile] = useState<File>(),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false);
  const version = useRef(0);
  const choose = (s: string) => {
    version.current++;
    setLoading(false);
    setChoice(s);
    setFile(undefined);
    setError('');
  };
  async function upload(next?: File) {
    if (!next) return;
    const request = ++version.current;
    setLoading(true);
    setError('');
    try {
      if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(next.type) || next.size > 2 * 1024 * 1024)
        throw Error('Choose a PNG, JPEG, WebP, AVIF or GIF up to 2 MB.');
      const url = URL.createObjectURL(next);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
      if (request === version.current) {
        setChoice('upload');
        setFile(next);
      }
    } catch (e) {
      if (request === version.current)
        setError(e instanceof DOMException ? 'This image could not be opened.' : (e as Error).message);
    } finally {
      if (request === version.current) setLoading(false);
    }
  }
  return (
    <div className="banner-picker">
      <Surface value={choice} file={file || assets.get('media/' + choice)}>
        <strong>{title || 'Untitled'}</strong>
      </Surface>
      <h3>Presets</h3>
      <div className="banner-presets">
        {Array.from(presets, ([name, background]) => (
          <button
            key={name}
            aria-pressed={choice === name}
            style={{ background }}
            onClick={() => choose(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <h3>Solid color</h3>
      <div className="banner-colors">
        {colors.map((c) => (
          <button
            key={c}
            aria-label={'Use ' + c}
            aria-pressed={choice === c}
            style={{ background: c }}
            onClick={() => choose(c)}
          />
        ))}
        <input
          type="color"
          aria-label="Custom banner color"
          value={solid(choice) ? choice : '#557799'}
          onChange={(e) => choose(e.target.value)}
        />
      </div>
      <label className="banner-file">
        <Icon name="image" size={17} /> {file?.name || 'Upload image or GIF'} <small>2 MB max</small>
        <input
          aria-label="Upload image or GIF"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <footer>
        {value && (
          <button className="action" disabled={disabled} onClick={() => save('')}>
            Remove banner
          </button>
        )}
        <button
          className="primary"
          disabled={disabled || loading || !!error}
          onClick={() => save(choice, file)}
        >
          {value ? 'Save banner' : 'Apply banner'}
        </button>
      </footer>
    </div>
  );
}
