import {calendarEvents, eventKinds, eventsOnDate, localDate, occurrenceComplete, reminderWhen, upcomingEvents, validEventDate} from './calendar-events.mjs';
import {dashboard, shiftDay} from './dashboard.mjs';
import {index} from './domain.mjs';
import {INBOX_ID, inboxItems, inboxReminderId} from './inbox.mjs';
import {queryOf, queryResults} from './query-block.mjs';
import {collectLabels, searchMatcher} from './search.mjs';
import {taskCatalog} from './tasks.mjs';

export const QUERY_PRESETS = [
  {label: 'Open tasks', query: 'is:todo'},
  {label: 'Due today', query: 'is:todo date:today'},
  {label: 'This week', query: 'is:todo date:"this week"'},
  {label: 'Recently edited', query: 'changed:7d'},
  {label: 'With links', query: 'has:link'},
  {label: 'Questions', query: 'is:question'},
  {label: 'Quotes', query: '#quote'},
];

const ACTIONABLE_KINDS = new Set(['exam', 'bill', 'renewal', 'subscription', 'task', 'target', 'other']);
const kindMeta = id => eventKinds.find(k => k.id === id) || eventKinds.at(-1);

function countdownHorizon(days) {
  if (days <= 0) return 1;
  if (days <= 14) return 14;
  if (days <= 30) return 30;
  if (days <= 90) return 90;
  return 365;
}

/**
 * Upcoming and overdue countdown reminders, enriched with horizon progress (0..1),
 * urgency band, category metadata, and whether completion is supported.
 */
export function countdownItems(doc, today = localDate()) {
  const raw = upcomingEvents(calendarEvents(doc), today).filter(e => e.countdown);
  const items = raw.map(event => {
    const meta = kindMeta(event.kind);
    const horizon = countdownHorizon(event.days);
    const progress = event.days <= 0 ? 1 : Math.max(0.06, Math.min(1, 1 - event.days / horizon));
    const urgency = event.days < 0 ? 'overdue' : event.days === 0 ? 'today' : event.days <= 7 ? 'soon' : 'calm';
    return {
      ...event,
      when: reminderWhen(event),
      kindName: meta.name,
      icon: meta.icon,
      horizon,
      progress,
      urgency,
      actionable: ACTIONABLE_KINDS.has(event.kind),
    };
  });
  return {
    items,
    hero: items.find(i => i.days >= 0) || items[0] || null,
    overdueCount: items.filter(i => i.days < 0).length,
    upcomingCount: items.filter(i => i.days >= 0).length,
  };
}

/** Live Inbox capture queue enriched with child counts and task/reminder state. */
export function inboxQueue(doc) {
  const nodes = doc.tables.bullets;
  const idx = index(nodes);
  const events = new Set(calendarEvents(doc).map(e => e.id));
  const items = inboxItems(doc)
    .filter(n => !n.mirrorSourceId && !n.mirrorRootId)
    .map(node => ({
      id: node.id,
      text: (node.text || '').trim() || 'Untitled capture',
      isTask: node.taskState !== 'NONE',
      isDone: node.taskState === 'DONE',
      hasReminder: events.has(inboxReminderId(node.id)),
      childrenCount: (idx.children.get(node.id) || []).length,
      createdAt: doc.web?.noteTimes?.[node.id]?.createdAt || 0,
    }));
  return {items, total: items.length, inboxExists: nodes.some(n => n.id === INBOX_ID)};
}

/** Strip optional leading "#query " prefix so users can paste raw #query bullets directly. */
export function normalizeQuery(raw) {
  const text = String(raw || '').trim();
  const parsed = queryOf(text);
  return parsed !== null ? parsed : text;
}

/**
 * Evaluate a live query reusing search.mjs and query-block.mjs semantics.
 * Returns matched items, total count, and up to 6 existing workspace #tags as quick suggestions.
 */
export function runDashboardQuery(doc, rawQuery, limit = 10, now = Date.now()) {
  const nodes = doc.tables.bullets;
  const query = normalizeQuery(rawQuery);
  const topTags = collectLabels(nodes, '#').slice(0, 6);
  if (!query) return {query: '', total: 0, items: [], topTags};
  const matches = searchMatcher(nodes, doc.tables.media || [], doc.web?.noteTimes || {}, now);
  const hidden = new Set(nodes.filter(n => n.pageRole === 'body').map(n => n.id));
  const {total, items} = queryResults(nodes, '__dashboard_query__', query, matches, {limit, hidden});
  return {query, total, items, topTags};
}

/** Build a month grid (35 or 42 cells) enriched with tasks, events, countdowns, habits, focus & journal signals. */
export function monthOverview(doc, year, month, weekStart = 1, today = localDate()) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = (first.getUTCDay() - weekStart + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = Math.ceil((lead + daysInMonth) / 7) * 7;
  const startIso = new Date(Date.UTC(year, month - 1, 1 - lead)).toISOString().slice(0, 10);
  const dates = Array.from({length: cellCount}, (_, i) => shiftDay(startIso, i));
  const dateSet = new Set(dates);

  const byDate = new Map(dates.map(date => [date, {
    date,
    day: Number(date.slice(-2)),
    inMonth: Number(date.slice(0, 4)) === year && Number(date.slice(5, 7)) === month,
    isToday: date === today,
    isPast: date < today,
    tasks: 0,
    doneTasks: 0,
    deadlines: 0,
    events: 0,
    countdowns: 0,
    habits: 0,
    focusMinutes: 0,
    journalId: '',
  }]));

  // Tasks (scheduled or due on a date in the grid)
  const catalog = taskCatalog(doc, today).tasks;
  for (const {node, plan, deadline} of catalog) {
    const scheduled = plan.taskPlanning === 'ACTIVE' ? plan.scheduledDate : '';
    const seen = new Set();
    for (const d of [scheduled, deadline]) {
      if (!validEventDate(d) || !dateSet.has(d) || seen.has(d)) continue;
      seen.add(d);
      const cell = byDate.get(d);
      if (node.taskState === 'DONE') cell.doneTasks++;
      else if (node.taskState === 'TODO') {
        cell.tasks++;
        if (d === deadline) cell.deadlines++;
      }
    }
  }

  // Calendar events & countdowns
  const events = calendarEvents(doc);
  for (const date of dates) {
    const cell = byDate.get(date);
    for (const event of eventsOnDate(events, date)) {
      if (!occurrenceComplete(event, date)) {
        cell.events++;
        if (event.countdown) cell.countdowns++;
      }
    }
  }

  // Habits & focus minutes
  const data = dashboard(doc);
  for (const [key, done] of Object.entries(data.checks)) {
    if (!done) continue;
    const d = key.slice(-10);
    if (byDate.has(d)) byDate.get(d).habits++;
  }
  for (const session of Object.values(data.focusSessions)) {
    const d = localDate(new Date(session.endedAt));
    if (byDate.has(d)) byDate.get(d).focusMinutes += Math.round(session.minutes || 0);
  }

  // Journal notes
  for (const node of doc.tables.bullets) {
    const jd = node.journalDate || (/^journal-(\d{4}-\d{2}-\d{2})$/.exec(node.id)?.[1] || '');
    if (jd && byDate.has(jd) && !byDate.get(jd).journalId) byDate.get(jd).journalId = node.id;
  }

  const cells = dates.map(d => byDate.get(d)).filter(Boolean);
  const activeDays = cells.filter(c => c.inMonth && (c.habits > 0 || c.focusMinutes > 0 || !!c.journalId)).length;
  const upcomingCount = cells.filter(c => c.inMonth && c.date >= today && (c.tasks > 0 || c.events > 0)).length;
  const weekdays = Array.from({length: 7}, (_, i) => {
    const dayIdx = (weekStart + i) % 7;
    return new Date(Date.UTC(2024, 0, 7 + dayIdx)).toLocaleDateString(undefined, {weekday: 'narrow', timeZone: 'UTC'});
  });
  return {
    year,
    month,
    label: new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString(undefined, {month: 'long', year: 'numeric', timeZone: 'UTC'}),
    weekdays,
    cells,
    activeDays,
    upcomingCount,
  };
}

/** Compact summary for a clicked date inside Mini calendar. */
export function dayGlance(doc, date, today = localDate()) {
  const tasks = taskCatalog(doc, date).tasks
    .filter(({node, plan, deadline}) => node.taskState === 'TODO' && ((plan.taskPlanning === 'ACTIVE' && plan.scheduledDate === date) || deadline === date))
    .map(({node, plan, deadline}) => ({
      id: node.id,
      title: (node.text || '').trim() || 'Untitled task',
      time: plan.taskPlanning === 'ACTIVE' && plan.scheduledDate === date ? plan.taskStartTime || '' : '',
      isDeadline: deadline === date,
    }));
  const events = eventsOnDate(calendarEvents(doc), date)
    .filter(e => !occurrenceComplete(e, date))
    .map(e => ({id: e.id, title: e.title, time: e.time || '', countdown: !!e.countdown}));
  const data = dashboard(doc);
  const habits = Object.entries(data.checks).filter(([key, done]) => done && key.endsWith(':' + date)).length;
  const focusMinutes = Object.values(data.focusSessions)
    .filter(s => localDate(new Date(s.endedAt)) === date)
    .reduce((sum, s) => sum + Math.round(s.minutes || 0), 0);
  const journal = doc.tables.bullets.find(n => n.journalDate === date || n.id === 'journal-' + date);
  return {date, isToday: date === today, tasks, events, habits, focusMinutes, journalId: journal?.id || ''};
}
