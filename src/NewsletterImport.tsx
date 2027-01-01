import { useEffect, useMemo, useRef, useState } from 'react';
import { Mail, X } from 'lucide-react';
import { inboxItems } from './inbox.mjs';
import { makeLetter, parseLetterFile } from './newsletters.mjs';
import type { Workspace } from './data-store';
import type { Letter } from './feed-store';

const blank = { title: '', publisher: '', body: '', date: 0 };
export function NewsletterImport({
  doc,
  close,
  save,
}: {
  doc: Workspace;
  close: () => void;
  save: (issue: Letter) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(blank),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [mode, choose] = useState('Paste');
  const messages = useMemo<{ id: string; text: string }[]>(
    () => (mode === 'Inbox' ? inboxItems(doc) : []),
    [mode, doc.tables.bullets],
  );
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function run(task: () => Promise<void>) {
    wait(true);
    fail('');
    try {
      await task();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not import newsletter.');
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      className="feed-organize fr-notes feed-import"
      ref={dialog}
      aria-label="Import newsletter"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void run(async () => save(await makeLetter(draft)));
        }}
      >
        <header>
          <strong>Import newsletter</strong>
          <button disabled={busy} type="button" aria-label="Close import" onClick={close}>
            <X size={16} />
          </button>
        </header>
        <div className="feeds-actions">
          {['Paste', 'File', 'Inbox'].map((label) => (
            <button
              disabled={busy}
              key={label}
              type="button"
              aria-pressed={mode === label}
              onClick={() => {
                choose(label);
                fail('');
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === 'File' && (
          <label>
            Email or text file (up to 1 MiB)
            <input
              disabled={busy}
              type="file"
              accept=".eml,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void run(async () => set(await parseLetterFile(file)));
              }}
            />
          </label>
        )}
        {mode === 'Inbox' && (
          <>
            <label>
              Inbox message
              <select
                disabled={busy}
                defaultValue=""
                onChange={(e) => {
                  const item = messages.find((n) => n.id === e.target.value);
                  if (item) {
                    const [title, ...rest] = item.text.split('\n');
                    set({ title, body: rest.join('\n').trim() || title, publisher: 'Inbox', date: 0 });
                  }
                }}
              >
                <option value="" disabled>
                  Select an Inbox bullet
                </option>
                {messages
                  .filter((n) => n.text.trim())
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.text.split('\n')[0].slice(0, 80)}
                    </option>
                  ))}
              </select>
            </label>
            <small>Copies the selected bullet text only. The original stays in Inbox.</small>
          </>
        )}
        <label>
          Issue title
          <input
            required
            disabled={busy}
            value={draft.title}
            maxLength={240}
            onChange={(e) => set({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          Publication
          <input
            disabled={busy}
            value={draft.publisher}
            maxLength={120}
            placeholder="Optional"
            onChange={(e) => set({ ...draft, publisher: e.target.value })}
          />
        </label>
        <label>
          Newsletter text
          <textarea
            rows={7}
            required
            disabled={busy}
            value={draft.body}
            maxLength={100000}
            onChange={(e) => set({ ...draft, body: e.target.value })}
          />
        </label>
        <small>
          Private copy on this device only. Images and attachments are excluded. Clearing browser data
          removes imported issues.
        </small>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button disabled={busy || !draft.title.trim() || !draft.body.trim()}>
            <Mail size={15} />
            {busy ? 'Working…' : 'Import issue'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
