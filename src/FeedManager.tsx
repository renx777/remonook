import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Pause, X } from 'lucide-react';
import type { FeedGroup, Source } from './feed-store';

export function SiteIcon({ source, enabled }: { source: Source; enabled: boolean }) {
  const [failed, setFailed] = useState(false);
  const url = new URL(source.url);
  if (!enabled || failed)
    return (
      <span className="feed-icon" aria-hidden>
        {Array.from(source.title)[0]?.toUpperCase()}
      </span>
    );
  return (
    <img
      className="feed-icon"
      loading="lazy"
      alt=""
      referrerPolicy="no-referrer"
      src={url.origin + '/favicon.ico?v=1'}
      onError={() => setFailed(true)}
    />
  );
}
export function FeedManager({
  sources,
  groups,
  icons,
  setIcons,
  autoRead,
  setAutoRead,
  close,
  save,
  unsubscribe,
}: {
  sources: Source[];
  groups: FeedGroup[];
  icons: boolean;
  setIcons: (b: boolean) => void;
  autoRead: boolean;
  setAutoRead: (b: boolean) => void;
  close: () => void;
  save: (url: string, name: string, paused: boolean, folders: string[]) => Promise<void>;
  unsubscribe: (url: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [term, search] = useState(''),
    [selected, pick] = useState<Source>(),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const matches = sources.filter((s) =>
    (s.title + ' ' + s.url).toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <dialog
      className="feed-organize feed-manager"
      ref={ref}
      aria-label="Manage subscriptions"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <strong>{selected ? 'Edit subscription' : 'Manage subscriptions'}</strong>
        <button type="button" disabled={busy} onClick={close} aria-label="Close subscriptions">
          <X size={16} />
        </button>
      </header>
      {selected ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            fail('');
            const data = new FormData(e.currentTarget);
            try {
              await save(
                selected.url,
                String(data.get('title')),
                data.has('paused'),
                data.getAll('folders').map(String),
              );
              pick(undefined);
              search('');
            } catch (err) {
              fail(err instanceof Error ? err.message : 'Unable to save changes.');
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Display name
            <input
              name="title"
              maxLength={160}
              defaultValue={selected.title}
              placeholder={selected.publisher || selected.title}
            />
          </label>
          <small>
            {selected.url}
            <br />
            Last updated {new Date(selected.updated).toLocaleString()}
          </small>
          <label className="fm-choice">
            <input type="checkbox" name="paused" defaultChecked={selected.paused} />
            Pause automatic refresh
          </label>
          {groups.some((g) => !g.smart) && (
            <fieldset>
              <legend>Folders</legend>
              {groups
                .filter((g) => !g.smart)
                .map((g) => (
                  <label key={g.id}>
                    <input
                      type="checkbox"
                      name="folders"
                      value={g.id}
                      defaultChecked={g.urls.includes(selected.url)}
                    />
                    {g.name}
                  </label>
                ))}
            </fieldset>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" disabled={busy} onClick={() => unsubscribe(selected.url)}>
              Unsubscribe…
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                pick(undefined);
                fail('');
              }}
            >
              Back
            </button>
            <button disabled={busy}>Save</button>
          </footer>
        </form>
      ) : (
        <>
          <input
            type="search"
            value={term}
            onChange={(e) => search(e.target.value)}
            aria-label="Find subscription"
            placeholder="Find by name or address"
          />
          <div className="fm-list">
            {matches.map((s) => (
              <button key={s.url} onClick={() => pick(s)}>
                <SiteIcon source={s} enabled={icons} />
                <span>
                  {s.title}
                  <small>
                    {new URL(s.url).hostname} · {s.entries.filter((e) => !e.read).length} unread
                  </small>
                </span>
                {s.paused && <Pause size={14} aria-label="Paused" />}
                <ChevronRight size={14} />
              </button>
            ))}
            {!matches.length && <p>No matching subscriptions.</p>}
          </div>
          <label className="fm-choice">
            <input type="checkbox" checked={icons} onChange={(e) => setIcons(e.target.checked)} />
            Load site icons from publishers
          </label>
          <small>When enabled, your browser contacts each visible feed’s site.</small>
          <label className="fm-choice">
            <input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} />
            Mark articles read when opened
          </label>
        </>
      )}
    </dialog>
  );
}
