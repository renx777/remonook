// Settings → Connected Projects (preview). Staging and local builds only. Read-only: it reduces synthetic
// examples with the real adapters and writes nothing to the workspace, storage or network.
import {useEffect, useMemo, useState, type ReactElement} from 'react';
import {collect, reduce, detectAdapters, adapterById} from './connected/reducer.mjs';
import {EXAMPLES} from './connected/fixtures.mjs';
import {createDeskReader, defaultDesk, findDesks, scanWorkspace, ROSTER_SIZE} from './connected/sources/desk-outline.mjs';
import {accountLocalKey} from './data';
import './connected-projects.css';

type Warning = {key: string; kind: string; severity: 'blocker' | 'attention' | 'info'; message: string; evidence: string[]};
type Event = {sourceId: string; rawKind?: string; kind: string; from?: string; to?: string[]; summary: string; at: string | null; url?: string | null; pr?: number; head?: string; validity: string; diagnostics: string[]};
type Task = {task: string; status: string; owner: string | null; handoff: {from: string; to: string; pr: number; head: string} | null; messages?: number};

const SEVERITY_LABEL = {blocker: 'Blocker', attention: 'Needs attention', info: 'Information'} as const;
const time = (at: string | null) => at ? new Date(at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'unknown time';
const shortSha = (sha?: string) => sha ? sha.slice(0, 7) : '';

function SourceLink({url, label}: {url?: string | null; label: string}) {
  // URLs come from githubUrl(), built from IDs. Anything else is shown as text only.
  return url && url.startsWith('https://github.com/') ? <a href={url} target="_blank" rel="noreferrer noopener">{label}</a> : null;
}

type Props = {nodes?: any[] | null};
const LIVE = 'live';
const DESK_KEY = () => accountLocalKey('remo-connected-desk');
function storedDesk() { try { return localStorage.getItem(DESK_KEY()) || ''; } catch { return ''; } }

export default function ConnectedProjects({nodes}: Props = {}): ReactElement | null {
  const live = Array.isArray(nodes);
  // Starts on the live desk; until the workspace has loaded, the first example stands in.
  const [exampleId, setExampleId] = useState(LIVE);
  const isLive = live && exampleId === LIVE;
  const example = EXAMPLES.find(e => e.id === exampleId) || EXAMPLES[0];
  const detected = useMemo(() => !isLive && example.raw ? detectAdapters({files: {}, sampleComments: Object.values(example.raw.comments || {}).flat() as {body: string}[]}) : [], [example, isLive]);
  const firstChoice = detected.find(d => example.adapters.includes(d.id))?.id || example.adapters[0];
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const adapterId = isLive ? 'rn2' : chosen[example.id] || firstChoice;
  const [tab, setTab] = useState<'overview' | 'attention'>('overview');

  // Live desk: found in this account's own notes. The choice stays on this device and is never synced.
  // One linear pass per workspace change; the desk itself is replayed only when its own bullets change.
  const scan = useMemo(() => isLive ? scanWorkspace(nodes) : null, [isLive, nodes]);
  const desks = useMemo(() => scan ? findDesks(nodes, scan) : [], [scan, nodes]);
  const [readDesk] = useState(createDeskReader);
  const [deskChoice, setDeskChoice] = useState(storedDesk);
  const deskId = defaultDesk(desks, deskChoice);
  const emptyDesk = isLive && !!deskId && desks.find(d => d.id === deskId)?.threads === 0;
  const chooseDesk = (id: string) => { setDeskChoice(id); try { localStorage.setItem(DESK_KEY(), id); } catch {} };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!isLive) return; const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, [isLive]);

  // The reader returns the same result object until the desk's own bullets or the clock change,
  // so the reduce below is skipped for edits elsewhere in the workspace.
  const liveRead = useMemo(() => {
    if (!isLive || !deskId || emptyDesk) return null;
    const observedAt = new Date(now).toISOString().replace(/\.\d+Z$/, 'Z');
    return readDesk(nodes!, deskId, {observedAt, scan: scan || undefined});
  }, [isLive, deskId, emptyDesk, nodes, scan, readDesk, now]);

  const state = useMemo(() => {
    try {
      if (isLive) {
        if (!liveRead) return {value: null, error: ''};
        return liveRead.facts ? {value: reduce(liveRead.facts, {now}), error: ''} : {value: null, error: liveRead.error};
      }
      const facts = collect(example.raw, {adapter: adapterId, observedAt: example.observedAt, access: 'synthetic', desk: example.desk || undefined});
      return {value: reduce(facts, {now: Date.parse(example.observedAt)}), error: ''};
    } catch (error) {
      return {value: null, error: (error as Error).message};
    }
  }, [example, adapterId, isLive, liveRead, now]);
  const s = state.value;
  const bySource = useMemo(() => new Map<string, Event>([...(s?.events || []), ...(s?.flagged || []), ...(s?.context || [])].map((e: Event) => [e.sourceId, e])), [s]);
  const warnings: Warning[] = s?.warnings || [];

  return <section className="connected-projects" aria-label="Connected Projects">
    <div className="settings-section-heading">
      <h3>Connected Projects <span className="connected-badge">{isLive ? 'Preview · Read-only · Your notes' : 'Preview · Synthetic data'}</span></h3>
      <p>{isLive
        ? 'Reads the Agent desk in this account\'s notes and shows where each task stands. Nothing is changed, sent or connected. Your choice of desk stays on this device.'
        : 'See how RemoNook reads agent coordination from a repository or an Agent desk. This preview uses invented examples, saves nothing and connects to nothing.'}</p>
    </div>
    <div className="connected-controls">
      <label>Source
        <select value={isLive ? LIVE : example.id} onChange={e => {setExampleId(e.target.value); setTab('overview');}}>
          {live && <option value={LIVE}>Your Agent desk</option>}
          {EXAMPLES.map(e => <option key={e.id} value={e.id}>{e.label} (synthetic)</option>)}
        </select>
      </label>
      {isLive && desks.length > 1 && <label>Desk
        <select value={deskId} onChange={e => chooseDesk(e.target.value)}>
          <option value="" disabled>Choose a desk…</option>
          {desks.map(d => <option key={d.id} value={d.id}>{d.title} · {d.path}</option>)}
        </select>
      </label>}
      {!isLive && <label>Protocol
        <select value={adapterId} onChange={e => setChosen(c => ({...c, [example.id]: e.target.value}))}>
          {example.adapters.map(id => {
            const a = adapterById(id), d = detected.find(x => x.id === id);
            return <option key={id} value={id}>{a?.label}{a?.status === 'unsupported' ? ' (not supported yet)' : ''}{d && d.confidence > 0.25 ? ' · detected' : ''}</option>;
          })}
        </select>
      </label>}
    </div>
    {isLive && !desks.length && <p className="dialog-muted" role="status">No “Session messages” or “Agent desk” bullet in this account’s notes. The desk is only visible while you are signed in to the account that holds it.</p>}
    {emptyDesk && <p className="dialog-muted" role="status">This desk has no threads yet, so there is nothing to show. {desks.length > 1 ? 'Choose another desk above.' : 'Threads appear here once agents post to it.'}</p>}
    {isLive && desks.length > 1 && !deskId && <p className="dialog-muted" role="status">Several desks found. Choose one to read.</p>}
    {state.error && <p role="alert" className="connected-error">{isLive ? 'The desk could not be read' : 'This example could not be read'}: {state.error}</p>}
    {s && <>
      <p className="connected-meta" role="status">
        {isLive ? <>{desks.find(d => d.id === deskId)?.path} · {s.adapter.label} · read from this device’s copy of your notes, checked {time(s.freshness.observedAt)} · roster of {ROSTER_SIZE} assignments</>
          : <>{s.project.displayName ? <>{s.project.displayName} · </> : null}{s.adapter.label} · observed {time(s.freshness.observedAt)}</>}
      </p>
      <div className="connected-tabs" role="tablist" aria-label="Connected project views">
        <button type="button" role="tab" id="connected-tab-overview" aria-controls="connected-panel" aria-selected={tab === 'overview'} onClick={() => setTab('overview')}>Overview</button>
        <button type="button" role="tab" id="connected-tab-attention" aria-controls="connected-panel" aria-selected={tab === 'attention'} onClick={() => setTab('attention')}>Attention ({warnings.length})</button>
      </div>
      <div id="connected-panel" role="tabpanel" aria-labelledby={'connected-tab-' + tab} className="connected-panel">
        {tab === 'overview' ? <Overview state={s}/> : <Attention warnings={warnings} bySource={bySource}/>}
      </div>
    </>}
  </section>;
}

function Overview({state}: {state: any}) {
  const c = state.counts;
  const stats: [string, number][] = state.project.displayName
    ? [['Open issues', c.openIssues], ['Open PRs', c.openPulls], ['Awaiting takeover', c.awaitingTakeover], ['Blocked', c.blocked], ['Flagged messages', c.flagged]]
    : [['Tasks', c.tasks], ['Awaiting takeover', c.awaitingTakeover], ['Blocked', c.blocked], ['Flagged messages', c.flagged]];
  return <>
    <dl className="connected-stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h4>Tasks</h4>
    {state.tasks.length ? <ul className="connected-list">{state.tasks.map((t: Task) => <li key={t.task}>
      <strong>{/^\d+$/.test(t.task) ? '#' + t.task : t.task}</strong> · {t.status}
      {t.owner && <> · owner declared as <code>{t.owner}</code></>}
      {t.handoff && <> · handoff to <code>{t.handoff.to}</code> for PR {t.handoff.pr} @ <code>{shortSha(t.handoff.head)}</code></>}
      {t.messages !== undefined && <> · {t.messages} desk events</>}
    </li>)}</ul> : <p className="dialog-muted">No structured coordination found. The generic view is shown.</p>}
    {state.events.length > 0 && <>
      <h4>Recent coordination</h4>
      <ul className="connected-list">{[...state.events].reverse().slice(0, 8).map((e: Event) => <li key={e.sourceId}>
        <span className="connected-kind">{e.rawKind || e.kind}</span> <code>{e.from}</code> → <code>{(e.to || []).join(', ')}</code>
        {e.pr ? <> · PR {e.pr}{e.head ? <> @ <code>{shortSha(e.head)}</code></> : null}</> : null} · {time(e.at)}
        <div className="connected-summary">{e.summary}</div>
        <SourceLink url={e.url} label="Open source"/>
      </li>)}</ul>
    </>}
    {state.adapter.id === 'rn2' && <p className="dialog-muted">The desk view shows task state only. Individual desk events need a small harness update first.</p>}
    {state.context.length > 0 && <p className="dialog-muted">{state.context.length} plain comment{state.context.length === 1 ? '' : 's'} kept as context. Repository text is shown as plain text and never followed as instructions.</p>}
    {state.agents.length > 0 && <>
      <h4>Agents (declared)</h4>
      <ul className="connected-list">{state.agents.map((a: any) => <li key={a.alias}><code>{a.alias}</code> · last {a.lastKind || 'report'} {a.lastReportedAt ? time(a.lastReportedAt) : ''}</li>)}</ul>
      <p className="dialog-muted">Agent names are what each message declares. They are not verified identities, and nothing here grants approval.</p>
    </>}
  </>;
}

function Attention({warnings, bySource}: {warnings: Warning[]; bySource: Map<string, Event>}) {
  if (!warnings.length) return <p className="dialog-muted">Nothing needs attention.</p>;
  return <ul className="connected-list connected-warnings">{warnings.map(w => <li key={w.key} data-severity={w.severity}>
    <span className="connected-severity">{SEVERITY_LABEL[w.severity]}</span> {w.message}
    {w.evidence.map(id => {const e = bySource.get(id); return e ? <div key={id} className="connected-summary">{e.summary} <SourceLink url={e.url} label="Open source"/></div> : null;})}
  </li>)}</ul>;
}
