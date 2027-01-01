import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import type {Workspace} from './data';
import {EmojiText} from './AnimatedEmoji';
import {Icon} from './icons';
import {completeCalendarEvent, eventKinds, saveCalendarEvent} from './calendar-events.mjs';
import {inboxDestinations, INBOX_ID, processInbox} from './inbox.mjs';
import {addDays, relativeDay} from './natural-date.mjs';
import {countdownItems, dayGlance, inboxQueue, monthOverview, QUERY_PRESETS, runDashboardQuery} from './dashboard-phase5.mjs';
import './dashboard-phase5.css';

type Change = (update: (doc: Workspace) => Workspace) => void;
type BaseProps = {doc: Workspace; today: string; disabled: boolean; change: Change};

const fmtShortDate = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString(undefined, {month: 'short', day: 'numeric', ...(iso.slice(0, 4) !== String(new Date().getFullYear()) ? {year: 'numeric'} : {})});

const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

export function CountdownsWidget({doc, today, disabled, change, onCalendar}: BaseProps & {onCalendar: (date: string) => void}) {
  const {items, hero, overdueCount} = useMemo(() => countdownItems(doc, today), [doc.web.calendarEvents, today]);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDays(today, 14));
  const [kind, setKind] = useState('target');
  const [error, setError] = useState('');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled || !title.trim()) return;
    try {
      change(d => saveCalendarEvent(d, {
        title: title.trim(),
        date,
        time: '',
        kind,
        repeat: 'none',
        leadDays: 365,
        countdown: true,
        notes: '',
      }));
      setTitle('');
      setError('');
      setAdding(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const quickPreset = (label: string, presetDate: string, presetKind: string) => {
    setTitle(label);
    setDate(presetDate);
    setKind(presetKind);
    setAdding(true);
    setError('');
  };

  const nextYear = `${Number(today.slice(0, 4)) + 1}-01-01`;
  const rest = items.filter(i => i.key !== hero?.key);

  return <div className="dp5-countdowns">
    <div className="dp5-cd-bar">
      <small>{items.length ? `${items.length} tracked${overdueCount ? ` · ${overdueCount} overdue` : ''}` : 'Milestones & deadlines'}</small>
      <button type="button" className="dp5-chip-btn" disabled={disabled} aria-expanded={adding} onClick={() => {setAdding(!adding); setError('');}}>
        <Icon name={adding ? 'close' : 'plus'} size={13}/>{adding ? 'Cancel' : 'New'}
      </button>
    </div>

    {adding && <form className="dp5-cd-form" onSubmit={add}>
      <input autoFocus maxLength={160} aria-label="Countdown title" placeholder="Product launch, exam, trip…" value={title} onChange={e => setTitle(e.target.value)} required/>
      <div className="dp5-cd-form-row">
        <input type="date" aria-label="Countdown target date" value={date} onChange={e => setDate(e.target.value)} required/>
        <select aria-label="Countdown category" value={kind} onChange={e => setKind(e.target.value)}>
          {eventKinds.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </div>
      {error && <small role="alert" className="dp5-error">{error}</small>}
      <button className="dash-primary" disabled={disabled || !title.trim()}>Add countdown</button>
    </form>}

    {hero ? <>
      <div className={`dp5-cd-hero is-${hero.urgency}`}>
        <button type="button" className="dp5-cd-ring-btn" onClick={() => onCalendar(hero.occurrenceDate)} aria-label={`Open ${hero.title} on ${hero.occurrenceDate}`}>
          <svg className="dp5-cd-ring" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={RING_R} className="dp5-cd-track"/>
            <circle cx="32" cy="32" r={RING_R} className="dp5-cd-arc" style={{strokeDasharray: RING_C, strokeDashoffset: RING_C * (1 - hero.progress)} as CSSProperties}/>
          </svg>
          <span className="dp5-cd-num">{hero.days === 0 ? '!' : Math.abs(hero.days)}</span>
        </button>
        <div className="dp5-cd-hero-copy">
          <div className="dp5-cd-meta"><Icon name={hero.icon} size={13}/><span>{hero.kindName}</span></div>
          <button type="button" className="dp5-cd-title" onClick={() => onCalendar(hero.occurrenceDate)}><EmojiText text={hero.title}/></button>
          <small>{hero.when} · {fmtShortDate(hero.occurrenceDate)}</small>
        </div>
        {hero.actionable && <button type="button" className="dash-task-check" disabled={disabled} title="Mark done" aria-label={`Complete countdown ${hero.title}`} onClick={() => change(d => completeCalendarEvent(d, hero.id, hero.occurrenceDate))}><Icon name="check" size={12}/></button>}
      </div>

      {rest.length > 0 && <ul className="dp5-cd-list">
        {rest.slice(0, 4).map(item => <li key={item.key} className={`is-${item.urgency}`}>
          <button type="button" className="dp5-cd-row" onClick={() => onCalendar(item.occurrenceDate)}>
            <span className="dp5-cd-icon"><Icon name={item.icon} size={14}/></span>
            <span className="dp5-cd-info">
              <strong><EmojiText text={item.title}/></strong>
              <small>{fmtShortDate(item.occurrenceDate)}</small>
            </span>
            <span className="dp5-cd-pill">{item.days === 0 ? 'Today' : item.days < 0 ? `${-item.days}d late` : `${item.days}d`}</span>
          </button>
          <i className="dp5-cd-bar-track" aria-hidden="true"><b style={{width: `${Math.round(item.progress * 100)}%`}}/></i>
        </li>)}
      </ul>}
    </> : !adding && <div className="dp5-empty">
      <Icon name="anniversary" size={24}/>
      <p>Keep upcoming targets, exams and trips in sight.</p>
      <div className="dp5-presets">
        <button type="button" disabled={disabled} onClick={() => quickPreset('Exam', addDays(today, 14), 'exam')}>Exam +14d</button>
        <button type="button" disabled={disabled} onClick={() => quickPreset('Project launch', addDays(today, 30), 'target')}>Launch +30d</button>
        <button type="button" disabled={disabled} onClick={() => quickPreset('New Year', nextYear, 'target')}>New Year</button>
      </div>
    </div>}
  </div>;
}

export function InboxTriageWidget({doc, today, disabled, change, onNote}: BaseProps & {onNote: (id: string) => void}) {
  const {items, total} = useMemo(() => inboxQueue(doc), [doc.tables.bullets, doc.web.calendarEvents, doc.web.noteTimes]);
  const [selectedId, setSelectedId] = useState('');
  const [panel, setPanel] = useState<'' | 'schedule' | 'file'>('');
  const [schedDate, setSchedDate] = useState(today);
  const [schedTime, setSchedTime] = useState('');
  const [fileQuery, setFileQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {setSchedDate(today);}, [today]);

  const activeIndex = Math.max(0, items.findIndex((item: {id: string}) => item.id === selectedId));
  const active = items[activeIndex] || null;
  const destinations = useMemo(
    () => (panel === 'file' ? inboxDestinations(doc, fileQuery).filter((n: {id: string}) => n.id !== INBOX_ID).slice(0, 8) : []),
    [panel, fileQuery, doc]
  );

  const act = (fn: (d: Workspace) => Workspace, message: string) => {
    if (disabled || !active) return;
    try {
      change(fn);
      setStatus(message);
      setError('');
      setPanel('');
      setFileQuery('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!active || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'j' && items.length > 1) {e.preventDefault(); setSelectedId(items[(activeIndex + 1) % items.length].id); setPanel('');}
    else if (key === 'k' && items.length > 1) {e.preventDefault(); setSelectedId(items[(activeIndex - 1 + items.length) % items.length].id); setPanel('');}
    else if (key === 't' && !active.isTask) {e.preventDefault(); act(d => processInbox(d, active.id, {kind: 'task'}), 'Converted to task.');}
    else if (key === 's') {e.preventDefault(); setPanel(panel === 'schedule' ? '' : 'schedule');}
    else if (key === 'f') {e.preventDefault(); setPanel(panel === 'file' ? '' : 'file');}
    else if (key === 'o') {e.preventDefault(); onNote(active.id);}
  };

  if (!active) {
    return <div className="dp5-inbox dp5-empty">
      <span className="dp5-zero-badge"><Icon name="check" size={18}/></span>
      <strong>Inbox zero</strong>
      <p>Captures sent to Inbox appear here ready to file, schedule, or turn into tasks.</p>
      {status && <small role="status" className="dp5-status">{status}</small>}
    </div>;
  }

  const others = items.filter((item: {id: string}) => item.id !== active.id);

  return <div className="dp5-inbox" tabIndex={0} onKeyDown={onKeyDown} aria-label="Inbox triage queue">
    <div className="dp5-inbox-head">
      <span className="dp5-count-pill">{total} waiting</span>
      {status && <small role="status" className="dp5-status">{status}</small>}
    </div>

    <div className="dp5-triage-card">
      <button type="button" className="dp5-triage-text" onClick={() => onNote(active.id)}>
        <EmojiText text={active.text}/>
      </button>
      {(active.isTask || active.hasReminder || active.childrenCount > 0) && <div className="dp5-triage-badges">
        {active.isTask && <span>{active.isDone ? 'Done' : 'Task'}</span>}
        {active.hasReminder && <span>Scheduled</span>}
        {active.childrenCount > 0 && <span>{active.childrenCount} nested</span>}
      </div>}
      <div className="dp5-triage-actions">
        <button type="button" disabled={disabled || active.isTask} onClick={() => act(d => processInbox(d, active.id, {kind: 'task'}), 'Converted to task.')} title="Make task (T)">
          <Icon name="tasks" size={13}/>Task
        </button>
        <button type="button" disabled={disabled} aria-expanded={panel === 'schedule'} className={panel === 'schedule' ? 'is-on' : ''} onClick={() => setPanel(panel === 'schedule' ? '' : 'schedule')} title="Schedule reminder (S)">
          <Icon name="bell" size={13}/>Schedule
        </button>
        <button type="button" disabled={disabled} aria-expanded={panel === 'file'} className={panel === 'file' ? 'is-on' : ''} onClick={() => setPanel(panel === 'file' ? '' : 'file')} title="File to note (F)">
          <Icon name="folder" size={13}/>File
        </button>
        <button type="button" onClick={() => onNote(active.id)} title="Open note (O)">
          <Icon name="openNotes" size={13}/>Open
        </button>
      </div>

      {panel === 'schedule' && <form className="dp5-subpanel" onSubmit={e => {
        e.preventDefault();
        act(d => processInbox(d, active.id, {kind: 'schedule', date: schedDate, time: schedTime}), `Scheduled for ${relativeDay(schedDate, today)}.`);
      }}>
        <div className="dp5-quick-dates">
          <button type="button" onClick={() => setSchedDate(today)}>Today</button>
          <button type="button" onClick={() => setSchedDate(addDays(today, 1))}>Tomorrow</button>
          <button type="button" onClick={() => setSchedDate(addDays(today, 7))}>Next week</button>
        </div>
        <div className="dp5-cd-form-row">
          <input type="date" aria-label="Schedule date" value={schedDate} onChange={e => setSchedDate(e.target.value)} required/>
          <input type="time" aria-label="Schedule time" value={schedTime} onChange={e => setSchedTime(e.target.value)}/>
        </div>
        <button className="dash-primary" disabled={disabled}>Set reminder</button>
      </form>}

      {panel === 'file' && <div className="dp5-subpanel">
        <input autoFocus type="search" aria-label="Find destination note" placeholder="Move under note…" value={fileQuery} onChange={e => setFileQuery(e.target.value)}/>
        <div className="dp5-dest-list">
          <button type="button" disabled={disabled} onClick={() => act(d => processInbox(d, active.id, {kind: 'file', target: null}), 'Filed to Notes.')}>
            <Icon name="home" size={13}/><span>Notes (top level)</span>
          </button>
          {destinations.map((dest: {id: string; title: string; path: string}) => <button key={dest.id} type="button" disabled={disabled} onClick={() => act(d => processInbox(d, active.id, {kind: 'file', target: dest.id}), `Filed under ${dest.title}.`)}>
            <Icon name="folder" size={13}/><span><strong><EmojiText text={dest.title}/></strong>{dest.path && dest.path !== 'Notes' && <small>{dest.path}</small>}</span>
          </button>)}
        </div>
      </div>}
      {error && <small role="alert" className="dp5-error">{error}</small>}
    </div>

    {others.length > 0 && <div className="dp5-queue">
      {others.slice(0, showAll ? others.length : 4).map((item: {id: string; text: string; isTask: boolean; hasReminder: boolean}) => <button key={item.id} type="button" className="dp5-queue-row" onClick={() => {setSelectedId(item.id); setPanel('');}}>
        <span><EmojiText text={item.text}/></span>
        {(item.isTask || item.hasReminder) && <small>{item.hasReminder ? 'Scheduled' : 'Task'}</small>}
      </button>)}
      {others.length > 4 && <button type="button" className="dash-expand" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `+ ${others.length - 4} more in Inbox`}</button>}
    </div>}
    <button type="button" className="dash-widget-footer-link" onClick={() => onNote(INBOX_ID)}>Open Inbox <Icon name="forward" size={13}/></button>
  </div>;
}

export function LiveQueryWidget({doc, disabled, query: savedQuery, limit, onSaveQuery, onNote, onTask}: {
  doc: Workspace; disabled: boolean; query: string; limit: number;
  onSaveQuery: (query: string) => void; onNote: (id: string) => void; onTask: (id: string) => void;
}) {
  const [draft, setDraft] = useState(savedQuery);
  const [editing, setEditing] = useState(!savedQuery);

  useEffect(() => {setDraft(savedQuery); if (savedQuery) setEditing(false);}, [savedQuery]);

  const result = useMemo(() => runDashboardQuery(doc, savedQuery, limit), [doc.tables.bullets, doc.tables.media, doc.web.noteTimes, savedQuery, limit]);

  const commitQuery = (raw: string) => {
    const clean = raw.trim().slice(0, 500);
    setDraft(clean);
    if (!disabled) onSaveQuery(clean);
    setEditing(!clean);
  };

  return <div className="dp5-query">
    {editing ? <form className="dp5-query-form" onSubmit={e => {e.preventDefault(); commitQuery(draft);}}>
      <div className="dp5-query-input">
        <Icon name="hash" size={14}/>
        <input autoFocus={!!savedQuery} type="search" aria-label="Live query expression" placeholder="is:todo, #project, date:today…" maxLength={500} value={draft} onChange={e => setDraft(e.target.value)}/>
      </div>
      <button className="dash-primary" disabled={disabled}>Run</button>
    </form> : <div className="dp5-query-head">
      <button type="button" className="dp5-query-chip" disabled={disabled} onClick={() => setEditing(true)} title="Edit query">
        <Icon name="search" size={12}/><code>{result.query}</code>
      </button>
      <span className="dp5-count-pill">{result.total}</span>
    </div>}

    {!result.query && <div className="dp5-query-empty">
      <p>Use any <code>#query</code> or search expression. Pin multiple cards for different views.</p>
      <div className="dp5-presets">
        {QUERY_PRESETS.map(p => <button key={p.query} type="button" disabled={disabled} onClick={() => commitQuery(p.query)}>{p.label}</button>)}
      </div>
      {result.topTags.length > 0 && <>
        <small className="dp5-sublabel">Your tags</small>
        <div className="dp5-presets">
          {result.topTags.map(tag => <button key={tag} type="button" disabled={disabled} onClick={() => commitQuery(tag)}>{tag}</button>)}
        </div>
      </>}
    </div>}

    {result.query && !result.items.length && <div className="dp5-empty">
      <p>No notes match <code>{result.query}</code>.</p>
      <button type="button" className="dp5-chip-btn" disabled={disabled} onClick={() => setEditing(true)}>Edit query</button>
    </div>}

    {result.items.length > 0 && <ul className="dp5-query-list">
      {result.items.map(item => <li key={item.id}>
        {item.task && <button type="button" className={`dash-task-check ${item.done ? 'is-done' : ''}`} disabled={disabled} aria-label={`Toggle task ${item.text}`} aria-pressed={item.done} onClick={() => onTask(item.id)}><Icon name="check" size={12}/></button>}
        <button type="button" className={`dp5-query-row ${item.done ? 'is-done' : ''}`} onClick={() => onNote(item.id)}>
          <strong><EmojiText text={item.text || 'Untitled note'}/></strong>
          {item.path && <small>{item.path}</small>}
        </button>
      </li>)}
    </ul>}
    {result.total > result.items.length && <small className="dp5-more-hint">Showing {result.items.length} of {result.total} matches · adjust in Customize</small>}
  </div>;
}

export function MiniCalendarWidget({doc, today, weekStart, onCalendar, onNote}: {
  doc: Workspace; today: string; weekStart: 0 | 1; onCalendar: (date: string) => void; onNote: (id: string) => void;
}) {
  const [cursor, setCursor] = useState(() => ({year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7))}));
  const [selected, setSelected] = useState(today);

  const grid = useMemo(
    () => monthOverview(doc, cursor.year, cursor.month, weekStart, today),
    [doc.tables.bullets, doc.web.calendarEvents, doc.web.dashboard, weekStart, cursor.year, cursor.month, today]
  );
  const glance = useMemo(
    () => dayGlance(doc, selected, today),
    [doc.tables.bullets, doc.web.calendarEvents, doc.web.dashboard, selected, today]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(cursor.year, cursor.month - 1 + delta, 1));
    setCursor({year: next.getUTCFullYear(), month: next.getUTCMonth() + 1});
  };
  const goToday = () => {
    setCursor({year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7))});
    setSelected(today);
  };
  const isCurrentMonth = cursor.year === Number(today.slice(0, 4)) && cursor.month === Number(today.slice(5, 7));

  return <div className="dp5-month">
    <div className="dp5-month-head">
      <strong>{grid.label}</strong>
      <div className="dp5-month-nav">
        {!isCurrentMonth && <button type="button" className="dp5-today-btn" onClick={goToday}>Today</button>}
        <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}><Icon name="back" size={14}/></button>
        <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}><Icon name="chevron" size={14}/></button>
      </div>
    </div>

    <div className="dp5-month-weekdays" aria-hidden="true">
      {grid.weekdays.map((d, i) => <span key={i}>{d}</span>)}
    </div>

    <div className="dp5-month-grid" role="grid" aria-label={grid.label}>
      {grid.cells.map(cell => {
        if (!cell) return null;
        const hasPlan = cell.tasks > 0 || cell.events > 0;
        const hasDeadline = cell.deadlines > 0 || cell.countdowns > 0;
        const hasDone = cell.habits > 0 || cell.focusMinutes > 0 || cell.doneTasks > 0;
        const hasJournal = !!cell.journalId;
        const isSelected = cell.date === selected;
        return <button key={cell.date} type="button" role="gridcell"
          aria-selected={isSelected}
          aria-current={cell.isToday ? 'date' : undefined}
          aria-label={`${cell.date}${hasPlan ? `, ${cell.tasks + cell.events} planned` : ''}${hasDone ? ', active' : ''}`}
          className={`dp5-day${cell.inMonth ? '' : ' is-out'}${cell.isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
          onClick={() => setSelected(cell.date)}>
          <span>{cell.day}</span>
          <i className="dp5-dots" aria-hidden="true">
            {hasDeadline ? <b className="is-deadline"/> : hasPlan ? <b className="is-plan"/> : null}
            {hasDone && <b className="is-done"/>}
            {hasJournal && <b className="is-journal"/>}
          </i>
        </button>;
      })}
    </div>

    <div className="dp5-legend" aria-hidden="true">
      <span><b className="is-plan"/>Plan</span>
      <span><b className="is-deadline"/>Due</span>
      <span><b className="is-done"/>Active</span>
      <span><b className="is-journal"/>Journal</span>
      <small>{grid.activeDays} active d</small>
    </div>

    <div className="dp5-glance">
      <div className="dp5-glance-head">
        <strong>{relativeDay(selected, today)}</strong>
        <small>{fmtShortDate(selected)}</small>
      </div>
      <div className="dp5-glance-stats">
        {glance.tasks.length > 0 && <span>{glance.tasks.length} {glance.tasks.length === 1 ? 'task' : 'tasks'}</span>}
        {glance.events.length > 0 && <span>{glance.events.length} {glance.events.length === 1 ? 'reminder' : 'reminders'}</span>}
        {glance.focusMinutes > 0 && <span>{glance.focusMinutes}m focus</span>}
        {glance.habits > 0 && <span>{glance.habits} {glance.habits === 1 ? 'habit' : 'habits'}</span>}
        {!glance.tasks.length && !glance.events.length && !glance.focusMinutes && !glance.habits && !glance.journalId && <span>Quiet day</span>}
      </div>
      <div className="dp5-glance-actions">
        <button type="button" className="dash-widget-footer-link" onClick={() => onCalendar(selected)}>Open day <Icon name="forward" size={13}/></button>
        {glance.journalId && <button type="button" className="dash-widget-footer-link" onClick={() => onNote(glance.journalId)}>Journal <Icon name="forward" size={13}/></button>}
      </div>
    </div>
  </div>;
}
