// The break screen: while a Pomodoro break runs, it covers the app (a modal dialog, so nothing
// behind it can be clicked or typed into) and shows what you did today. It closes on its own
// when the break ends; "End break early" is there for when something cannot wait, unless the
// focus widget's settings turn it off. It also shows open to-dos, reminders and one of your quotes.
import React, { useEffect, useMemo, useState } from 'react';
import type { Workspace } from './data';
import { runningBreak, todayStats, dayBaseline, endTimer, breakExtras } from './focus-break.mjs';
import { updateWidget, dashboard } from './dashboard.mjs';
import { isDesktop, desktopInvoke } from './desktop';
import './break-overlay.css';
import {confirmAction} from './confirm-action';

/** The break's end time, shared with the desktop quick capture window (a separate window that has
 no notes loaded) through storage, so it can refuse to open during a break. */
export const BREAK_KEY = 'remo-break-until';
export const breakUntil = () => { try { const v = Number(localStorage.getItem(BREAK_KEY)); return v > Date.now() ? v : 0; } catch { return 0; } };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Records today's starting bullets as soon as the workspace opens, so "bullets added" counts from
 the first use of the day rather than from the first break. */
export function useDayBaseline(doc: Workspace | null, storageKey: string) {
  useEffect(() => { if (doc) dayBaseline(storageKey, doc.tables.bullets.map(n => n.id)); }, [!!doc, storageKey]);
}

export function BreakOverlay({ doc, storageKey, disabled, onChange }: { doc: Workspace; storageKey: string; disabled: boolean; onChange: (update: (doc: Workspace) => Workspace) => void }) {
  const [now, setNow] = useState(Date.now());
  const brk = runningBreak(doc, now);
  useEffect(() => { if (!brk) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [!!brk]);
  // The break also ends here when the Dashboard and top bar timer are not mounted.
  useEffect(() => {
    const due = Object.values((dashboard(doc) as any).widgets || {}).find((w: any) => w?.kind === 'focus' && w.timer?.running && w.timer.mode !== 'focus' && w.timer.endsAt <= now) as any;
    if (due && !disabled) onChange(d => endTimer(d, due.id, now));
  }, [now, disabled]);
  // Tell the quick capture window, and bring the desktop window forward when a break starts so it
  // is noticed even when RemoNook was minimised or in the tray.
  const endsAt = brk?.endsAt || 0;
  useEffect(() => {
    try { if (endsAt) localStorage.setItem(BREAK_KEY, String(endsAt)); else localStorage.removeItem(BREAK_KEY); } catch { /* storage unavailable */ }
    if (endsAt && isDesktop()) void desktopInvoke('show_main_window').catch(() => {});
  }, [endsAt]);
  // Present only during a break, opened as a modal so the app behind cannot be used.
  const open = (d: HTMLDialogElement | null) => { if (d && !d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); } };
  const stats = useMemo(() => brk ? todayStats(doc, { baseline: dayBaseline(storageKey, doc.tables.bullets.map(n => n.id)), now }) : null, [!!brk, doc, storageKey]);
  const extras = useMemo(() => brk ? breakExtras(doc, { seed: brk.widget.timer?.cycle || '' }) : null, [!!brk, brk?.widget.timer?.cycle, doc]);
  const canSkip = brk?.widget.settings?.breakSkip !== false;
  const left = brk ? Math.max(0, Math.ceil((brk.endsAt - now) / 1000)) : 0;
  const back = brk ? new Date(brk.endsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  const endEarly = async () => {
    if (!brk || disabled || !canSkip || !await confirmAction({ title: 'End the break early?', message: 'You go back to work now.', confirm: 'End break' })) return;
    const t = brk.widget.timer;
    // Ending it now: the break's time is up, which hands the timer back to focus.
    onChange(d => endTimer(updateWidget(d, brk.widget.id, { timer: { ...t, endsAt: Date.now() - 1 } }), brk.widget.id));
  };
  const tiles: [string, string | number, string?][] = stats ? [
    ['Focus sessions', stats.focusSessions, stats.focusMinutes ? `${stats.focusMinutes} min focused` : undefined],
    ...(stats.bullets !== null ? [['Bullets added', stats.bullets] as [string, number]] : []),
    ['Cards reviewed', stats.cards],
    ['Pages read', stats.pages],
    ['Articles saved', stats.saved],
    ...(stats.tasks ? [['Tasks done', `${stats.tasksDone} of ${stats.tasks}`] as [string, string]] : []),
  ] : [];
  if (!brk || !stats || !extras) return null;
  return <dialog ref={open} className="break-overlay" aria-label="Break time" onCancel={e => e.preventDefault()}>
    <div className="break-card">
      <p className="break-kind">{brk.mode === 'long' ? 'Long break' : 'Short break'}</p>
      <p className="break-time" role="timer" aria-live="off">{fmt(left)}</p>
      <p className="break-note">Step away from the screen. RemoNook opens again at {back}.</p>
      {extras.quote && <figure className="break-quote"><blockquote>{extras.quote.text}</blockquote>{extras.quote.author && <figcaption>— {extras.quote.author}</figcaption>}</figure>}
      <div className="break-progress" role="img" aria-label={`${Math.round((1 - left / Math.max(1, brk.duration)) * 100)} percent of the break done`}><span style={{ width: `${(1 - left / Math.max(1, brk.duration)) * 100}%` }} /></div>
      <h2>Today so far</h2>
      <div className="break-stats">{tiles.map(([label, value, hint]) => <div key={label} className="break-tile"><strong>{value}</strong><span>{label}</span>{hint && <small>{hint}</small>}</div>)}</div>
      {(extras.todos.length > 0 || extras.reminders.length > 0) && <div className="break-lists">
        {extras.todos.length > 0 && <section><h2>Still to do{extras.openTodos > extras.todos.length ? ` · ${extras.openTodos}` : ''}</h2><ul>{extras.todos.map((t: any) => <li key={t.id}><span className="break-check" aria-hidden="true" /><span>{t.text}</span>{t.when && <small className={t.when === 'Overdue' ? 'is-late' : ''}>{t.when}</small>}</li>)}</ul></section>}
        {extras.reminders.length > 0 && <section><h2>Coming up</h2><ul>{extras.reminders.map((e: any) => <li key={e.key}><span>{e.title}</span><small className={/overdue/i.test(e.when) ? 'is-late' : ''}>{e.when}</small></li>)}</ul></section>}
      </div>}
      {canSkip && <button type="button" className="break-skip" disabled={disabled} onClick={endEarly}>End break early</button>}
    </div>
  </dialog>;
}
