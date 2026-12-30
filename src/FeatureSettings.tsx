import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { accountLocalKey } from './data-store';
import './feature-settings.css';

const groups = [
  {
    title: 'Writing',
    items: [
      ['capitalize', 'Automatic capitalization', 'Capitalize the first letter you type in an empty bullet.'],
      ['slash', 'Slash commands', 'Show quick actions when you type / in a bullet.'],
      ['emoji', 'Emoji suggestions', 'Suggest emojis when you type a colon and a name.'],
      ['traits', 'Trait suggestions', 'Suggest trait names as you type.'],
      ['connections', 'Backlinks', 'Show the Connections panel below your notes.'],
    ],
  },
  {
    title: 'Navigation',
    description:
      'Choose shortcuts for the sidebar, mobile navigation and Jump to. You can still follow links to hidden views.',
    items: [
      ['dashboard', 'Dashboard'],
      ['pinboard', 'Pinboard'],
      ['inbox', 'Inbox'],
      ['tasks', 'Tasks'],
      ['calendar', 'Calendar'],
      ['habits', 'Habits'],
      ['study', 'Study Desk'],
      ['pages', 'Pages'],
      ['bookshelf', 'Bookshelf'],
      ['bookmarks', 'Bookmarks'],
      ['feeds', 'Feeds'],
      ['mindmap', 'Mindmaps'],
      ['canvas', 'Canvas'],
    ],
  },
  {
    title: 'Dashboard',
    items: [
      ['habitsTab', 'Habits tab', 'Show your habits as a tab on the Dashboard.'],
    ],
  },
  {
    title: 'Sidebar',
    items: [
      ['starred', 'Starred', 'Show starred notes and saved searches.'],
      ['tags', 'Tags', 'Browse tags in the sidebar.'],
      ['now', 'Now bar', 'Show your schedule in the sidebar and on mobile when Calendar is enabled.'],
    ],
  },
] as const;

type Feature = (typeof groups)[number]['items'][number][0];
type Preferences = Partial<Record<Feature, boolean>>;
const defaults = { capitalize: false };
const FeatureContext = createContext<Preferences>(defaults);
export const FeatureProvider = FeatureContext.Provider;
export function useFeatures() {
  return useContext(FeatureContext);
}

export function visibleShortcut(preferences: Preferences) {
  return ([id]: string[]) => preferences[id as Feature] !== false;
}

function read(key: string): Preferences {
  const result: Preferences = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const group of groups) {
      for (const [id] of group.items) {
        if (typeof saved?.[id] === 'boolean') result[id] = saved[id];
      }
    }
  } catch {
    /* Use defaults if storage is unavailable. */
  }
  return result;
}

export function useFeaturePreferences() {
  const key = accountLocalKey('remo-feature-preferences-v1');
  const [revision, refresh] = useState(0);
  const preferences = useMemo(() => read(key), [key, revision]);
  const [error, setError] = useState('');
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === key || event.key === null) refresh((n) => n + 1);
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [key]);
  function change(id?: Feature, enabled?: boolean) {
    try {
      if (id) localStorage.setItem(key, JSON.stringify({ ...read(key), [id]: enabled }));
      else localStorage.removeItem(key);
      refresh((n) => n + 1);
      setError('');
    } catch {
      setError('Could not save this preference. Check device storage and try again.');
    }
  }
  return { preferences, change, error };
}

type Props = ReturnType<typeof useFeaturePreferences> & { feeds: boolean; canvas: boolean };
export function FeatureSettings({ preferences, change, error, feeds, canvas }: Props) {
  return (
    <section aria-label="Features" className="feature-settings">
      <div className="settings-section-heading">
        <h3>Features</h3>
        <p>Customize this workspace on this device. Your notes and saved data stay available.</p>
      </div>
      {error && <p role="alert">{error}</p>}
      {groups.map((group) => (
        <fieldset key={group.title}>
          <legend>{group.title}</legend>
          {'description' in group && <p>{group.description}</p>}
          {group.items.map(([id, label, hint]) => {
            if ((id === 'feeds' && !feeds) || (id === 'canvas' && !canvas)) return null;
            return (
              <label key={id} data-feature={id}>
                <span>
                  {label}
                  {hint && <small id={'feature-hint-' + id}>{hint}</small>}
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={label}
                  aria-describedby={hint ? 'feature-hint-' + id : undefined}
                  checked={preferences[id] !== false}
                  onChange={(event) => change(id, event.target.checked)}
                />
              </label>
            );
          })}
        </fieldset>
      ))}
      <button className="action" onClick={() => change()}>
        Restore feature defaults
      </button>
    </section>
  );
}
