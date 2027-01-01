import { useEffect, useRef, useState } from 'react';
import { Folder, ListFilter, X } from 'lucide-react';
import type { FeedGroup, Source } from './feed-store';
import { feedMatches } from './feeds.mjs';

export function FeedGroupDialog({
  initial,
  sources,
  rows,
  close,
  commit,
}: {
  initial: FeedGroup;
  sources: Source[];
  rows: { source: Source; searchText: string; item: { title: string } }[];
  close: () => void;
  commit: (value: FeedGroup, remove: boolean) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(initial),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [confirm, ask] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const kind = draft.smart ? 'smart feed' : 'folder';
  const ready =
    draft.name.trim() && (draft.smart ? /[^,\s]/.test(draft.include + draft.exclude) : draft.urls.length);
  const count = rows.filter(feedMatches(draft)).length;
  async function submit(remove = false) {
    if (busy || (!remove && !ready)) return;
    wait(true);
    try {
      await commit(
        { ...draft, name: draft.name.trim(), id: draft.id || 'group:' + crypto.randomUUID() },
        remove,
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not save. Check your browser storage.');
      wait(false);
    }
  }
  return (
    <dialog
      aria-label="Organize feeds"
      className="feed-organize"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirm) void submit();
        }}
      >
        <header>
          <strong>
            {initial.id ? 'Edit ' : 'New '}
            {kind}
          </strong>
          <button type="button" aria-label="Close organizer" disabled={busy} onClick={close}>
            <X size={17} />
          </button>
        </header>
        {confirm ? (
          <p>Delete “{initial.name}”? Subscriptions, articles and bookmarks stay in place.</p>
        ) : (
          <>
            {!initial.id && (
              <div className="feeds-actions">
                {[false, true].map((smart) => (
                  <button
                    type="button"
                    key={String(smart)}
                    aria-pressed={smart === draft.smart}
                    onClick={() => set({ ...draft, smart })}
                  >
                    {smart ? <ListFilter size={16} /> : <Folder size={16} />}
                    {smart ? 'Smart feed' : 'Folder'}
                  </button>
                ))}
              </div>
            )}
            <label>
              Name
              <input
                autoFocus
                required
                maxLength={60}
                value={draft.name}
                onChange={(e) => set({ ...draft, name: e.target.value })}
                placeholder={draft.smart ? 'Machine learning' : 'Technology'}
              />
            </label>
            {draft.smart ? (
              <>
                <p>Separate phrases with commas. Exclusions always win.</p>
                <label>
                  Include
                  <input
                    value={draft.include}
                    maxLength={240}
                    placeholder="AI, machine learning"
                    onChange={(e) => set({ ...draft, include: e.target.value })}
                  />
                </label>
                <label>
                  Exclude
                  <input
                    value={draft.exclude}
                    maxLength={240}
                    placeholder="Sponsored, deals"
                    onChange={(e) => set({ ...draft, exclude: e.target.value })}
                  />
                </label>
                <fieldset className="feed-rules">
                  <legend>Matching</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!draft.matchAll}
                      onChange={(e) => set({ ...draft, matchAll: e.target.checked })}
                    />
                    Match all included phrases
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!draft.titlesOnly}
                      onChange={(e) => set({ ...draft, titlesOnly: e.target.checked })}
                    />
                    Titles only
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!draft.monitor}
                      onChange={(e) => set({ ...draft, monitor: e.target.checked })}
                    />
                    Monitor in Keyword alerts
                  </label>
                </fieldset>
                <small>
                  {draft.titlesOnly ? 'Search titles only.' : 'Search titles, excerpts and source names.'}{' '}
                  {draft.monitor ? 'Unread matches appear in Alerts when feeds refresh.' : ''}
                </small>
              </>
            ) : (
              <fieldset>
                <legend>Subscriptions</legend>
                {sources.map((s) => (
                  <label key={s.url}>
                    <input
                      type="checkbox"
                      checked={draft.urls.includes(s.url)}
                      onChange={(e) =>
                        set({
                          ...draft,
                          urls: e.target.checked
                            ? [...draft.urls, s.url]
                            : draft.urls.filter((u) => u !== s.url),
                        })
                      }
                    />
                    {s.title}
                  </label>
                ))}
              </fieldset>
            )}
            <small aria-live="polite">
              {count} matching {count === 1 ? 'article' : 'articles'}
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {initial.id && (
            <button type="button" disabled={busy} onClick={() => ask(!confirm)}>
              {confirm ? 'Cancel' : 'Delete'}
            </button>
          )}
          {confirm ? (
            <button type="button" disabled={busy} onClick={() => void submit(true)}>
              Confirm deletion
            </button>
          ) : (
            <button type="submit" disabled={!ready || busy}>
              {initial.id ? 'Save changes' : 'Create ' + kind}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
