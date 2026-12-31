import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ComponentType,
  type ReactNode,
} from 'react';
import type { User } from 'firebase/auth';
import { CLOUD_API } from './cloud-config';
import { confirmAction } from './confirm-action';
import './shared-tasks.css';

type Link = {
  id: string;
  host: number;
  active: number;
  expires: number;
  name: string | null;
  code: string | null;
};
type Item = {
  id: string;
  link: string;
  title: string;
  due: number | null;
  sent: number;
  status: string;
  version: number;
  history: { action: string; at: number; due?: number }[];
};
type Data = { links: Link[]; tasks: Item[] };
type Command = Record<string, unknown>;
const Context = createContext<{ show: () => void; count: number } | null>(null);
export function SharedLauncher() {
  const value = useContext(Context);
  return value ? (
    <button className="phase6-link" onClick={value.show}>
      Shared tasks{value.count ? ' · ' + value.count : ''}
    </button>
  ) : null;
}
const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const closed = (item: Item) => ['Done', 'Cancelled', 'Declined'].includes(item.status);
export function SharedTasks({
  user,
  Dialog,
  children,
}: {
  user: User | null;
  Dialog: ComponentType<{ title: string; className: string; onClose: () => void; children: ReactNode }>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false),
    [data, setData] = useState<Data>({ links: [], tasks: [] });
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [dismissed, dismiss] = useState<string[]>([]);
  const running = useRef(false),
    sequence = useRef(0);
  const [ready, setReady] = useState(false);
  async function api(body: Command) {
    if (!user || !CLOUD_API) throw Error('Sign in to share tasks.');
    const token = await user.getIdToken();
    const response = await fetch(CLOUD_API + '/shared-tasks', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 404) throw Error('Shared tasks are unavailable on this server.');
    const value = await response.json();
    if (!response.ok) throw Error(value.error || 'Could not update shared tasks.');
    return value;
  }
  async function refresh(command?: Command) {
    if (!user || running.current) return false;
    const request = ++sequence.current;
    running.current = Boolean(command);
    if (command) setBusy(true);
    let saved = false;
    try {
      if (command) {
        await api(command);
        saved = true;
      }
      const next = await api({ action: 'list' });
      if (request !== sequence.current) return false;
      setData(next);
      setReady(true);
      setError('');
      return true;
    } catch (e) {
      if (request !== sequence.current) return false;
      setError(
        saved
          ? 'Saved. Refresh to see the latest status.'
          : (e as Error).message + ' Refresh before retrying.',
      );
      return saved;
    } finally {
      if (request === sequence.current) {
        running.current = false;
        setBusy(false);
      }
    }
  }
  const connected = data.links.length > 0;
  useEffect(() => {
    if (!user) return;
    const check = () => {
      if (!document.hidden) void refresh();
    };
    check();
    const timer = setInterval(check, open ? 10000 : connected ? 30000 : 600000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [open, user, connected]);
  const incoming = data.tasks.filter((t) => !t.sent && !closed(t));
  const now = Date.now();
  const alert = incoming.find((t) => t.due && t.due <= now && !dismissed.includes(t.id + ':' + t.due));
  const show = () => setOpen(true);
  return (
    <Context.Provider value={user ? { show, count: incoming.length } : null}>
      {children}
      {alert && !open && !error && (
        <aside className="shared-alert" role="status">
          <button onClick={show}>Reminder · {alert.title}</button>
          <button
            aria-label="Dismiss reminder"
            onClick={() => dismiss((old) => [...old, alert.id + ':' + alert.due])}
          >
            ×
          </button>
        </aside>
      )}
      {open && (
        <Dialog title="Shared tasks" className="image-dialog shared-dialog" onClose={() => setOpen(false)}>
          <div className="shared-body">
            <div className="shared-row">
              <small>Updates while RemoNook is open and online.</small>
              <button disabled={busy} onClick={() => refresh()}>
                Refresh
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            {!ready && !error && <p>Loading…</p>}
            {ready && <Board data={data} busy={busy} run={refresh} />}
          </div>
        </Dialog>
      )}
    </Context.Provider>
  );
}
function Board({ data, busy, run }: { data: Data; busy: boolean; run: (c: Command) => Promise<boolean> }) {
  const [tab, setTab] = useState('For me'),
    [name, setName] = useState(''),
    [code, setCode] = useState(''),
    [copy, setCopy] = useState('');
  const [title, setTitle] = useState(''),
    [time, setTime] = useState(''),
    [target, setTarget] = useState('');
  const token = useRef('');
  const active = data.links.filter((l) => l.active);
  const pending = data.links.filter((l) => !l.active);
  const list = data.tasks.filter((t) =>
    tab === 'History' ? closed(t) : tab === 'Sent' ? Boolean(t.sent) : !closed(t) && !t.sent,
  );
  useEffect(() => {
    if (!target && active.length === 1) setTarget(active[0].id);
  }, [target, active.length, active[0]?.id]);
  const recipient = active.find((l) => l.id === target);
  const people = tab === 'People' || !active.length;
  return (
    <fieldset disabled={busy} className="shared-board">
      {active.length > 0 && (
        <nav aria-label="Shared task views">
          {['For me', 'Sent', 'History', 'People'].map((v) => (
            <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>
              {v}
              {v === 'People' && pending.length ? ' · ' + pending.length : ''}
            </button>
          ))}
        </nav>
      )}
      {people ? (
        <>
          <h3>Connect with someone</h3>
          <p>
            Share a private code with someone you trust. After you confirm their name, either of you can
            assign tasks. Only shared tasks, reminder times and status changes are visible.
          </p>
          {data.links.map((l) => (
            <article key={l.id}>
              <strong>{l.name || 'Your invitation'}</strong>
              {!l.active && <small>Expires {when(l.expires)}</small>}
              {l.code ? (
                <>
                  <code>{l.code}</code>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(l.code!);
                        setCopy('Copied');
                      } catch {
                        setCopy('Select and copy the code above.');
                      }
                    }}
                  >
                    Copy code
                  </button>{' '}
                  {copy}
                </>
              ) : (
                !l.active &&
                (l.host ? (
                  <>
                    <p>Confirm this name with the person directly. Names are self-chosen.</p>
                    <button className="primary" onClick={() => run({ action: 'approve', id: l.id })}>
                      Confirm connection
                    </button>
                  </>
                ) : (
                  <p>Waiting for confirmation</p>
                ))
              )}
              <button
                onClick={async () => {
                  if (
                    !l.active ||
                    (await confirmAction({
                      title: 'Disconnect from ' + l.name + '?',
                      message:
                        'This permanently removes all tasks and history shared between you from both accounts.',
                      danger: true,
                      confirm: 'Disconnect',
                    }))
                  )
                    await run({ action: l.active ? 'disconnect' : 'withdraw', id: l.id });
                }}
              >
                {l.active ? 'Disconnect' : 'Cancel invitation'}
              </button>
            </article>
          ))}
          <label>
            Your name
            <input
              maxLength={40}
              value={name}
              placeholder="Name the other person will see"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {!pending.some((l) => l.host) && (
            <button
              className="primary"
              disabled={!name.trim()}
              onClick={() => {
                setCopy('');
                run({ action: 'invite', name });
              }}
            >
              Create 15-minute code
            </button>
          )}
          <label>
            Have a code?
            <input
              value={code}
              maxLength={20}
              onChange={(e) => setCode(e.target.value)}
              autoCapitalize="off"
              placeholder="Enter their code"
            />
          </label>
          <button
            disabled={!name.trim() || code.trim().length !== 20}
            onClick={async () => {
              if (await run({ action: 'join', name, code })) setCode('');
            }}
          >
            Request connection
          </button>
        </>
      ) : (
        <>
          {tab !== 'History' && (
            <form
              onChange={() => (token.current = '')}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!recipient) return;
                token.current ||= crypto.randomUUID();
                if (
                  await run({
                    action: 'create',
                    taskId: token.current,
                    id: recipient.id,
                    title,
                    due: time ? new Date(time).getTime() || -1 : null,
                  })
                ) {
                  setTitle('');
                  setTime('');
                  token.current = '';
                  setTab('Sent');
                }
              }}
            >
              <input
                required
                aria-label="Shared task title"
                placeholder="Buy groceries…"
                value={title}
                maxLength={200}
                onChange={(e) => setTitle(e.target.value)}
              />
              <div className="shared-row">
                <label>
                  Assign to
                  <select required value={recipient?.id || ''} onChange={(e) => setTarget(e.target.value)}>
                    <option value="" disabled>
                      Choose someone
                    </option>
                    {active.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Remind them (optional)
                  <input type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} />
                </label>
                <button className="primary" disabled={!title.trim() || !recipient}>
                  Assign
                </button>
              </div>
            </form>
          )}
          {tab === 'History' && <small>Most recent 100 closed tasks</small>}
          {!list.length && (
            <p>
              {tab === 'For me'
                ? 'Tasks assigned to you will appear here.'
                : tab === 'Sent'
                  ? 'Track tasks you assign here.'
                  : 'Completed, declined and cancelled tasks appear here.'}
            </p>
          )}
          {list.map((t) => (
            <article key={t.id}>
              <small>
                {t.sent ? 'To' : 'From'} {data.links.find((l) => l.id === t.link)?.name} · {t.status}
              </small>
              <strong>{t.title}</strong>
              {t.due && (
                <p>
                  {!closed(t) && t.due <= Date.now() ? 'Due now' : 'Reminder'} · {when(t.due)}
                </p>
              )}
              {Object.entries(
                t.sent
                  ? closed(t)
                    ? {}
                    : { Cancelled: 'Cancel task' }
                  : t.status === 'Done'
                    ? { Reopened: 'Reopen' }
                    : closed(t)
                      ? {}
                      : {
                          ...(t.status === 'Assigned' ? { Accepted: 'Accept' } : {}),
                          ...(t.status !== 'In progress' ? { 'In progress': 'Start' } : {}),
                          Done: 'Done',
                          ...(['Assigned', 'Accepted'].includes(t.status) ? { Declined: 'Decline' } : {}),
                        },
              ).map(([action, label]) => (
                <button
                  key={action}
                  onClick={async () => {
                    if ((await run({ action, id: t.id, version: t.version })) && action === 'Reopened')
                      setTab('For me');
                  }}
                >
                  {label}
                </button>
              ))}
              {!t.sent && !closed(t) && (
                <details>
                  <summary>Reschedule</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      run({
                        action: 'reschedule',
                        id: t.id,
                        version: t.version,
                        due: new Date(String(new FormData(e.currentTarget).get('due'))).getTime(),
                      });
                    }}
                  >
                    <input type="datetime-local" aria-label="New reminder time" name="due" required />
                    <button>Save reminder</button>
                  </form>
                </details>
              )}
              <details>
                <summary>Activity</summary>
                {t.history.map((h, i) => (
                  <p key={i}>
                    {when(h.at)} · {h.action}
                    {h.due ? ' → ' + when(h.due) : ''}
                  </p>
                ))}
              </details>
            </article>
          ))}
        </>
      )}
    </fieldset>
  );
}
