import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useBackClose } from './back-stack';
import { readingStats } from './feed-activity.mjs';

export function FeedActivity({
  library,
  unread,
  queued,
  close,
}: {
  library: Record<string, unknown>;
  unread: number;
  queued: number;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useBackClose(true, close);
  const [range, setRange] = useState(7);
  const stats = readingStats(library, Date.now(), range);
  const max = Math.max(1, ...stats.days.map((d) => d.count));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="feed-assist" aria-label="Feed activity" ref={ref} onCancel={close}>
      <div className="fa-line">
        <strong>Feed activity</strong>
        <button onClick={close} aria-label="Close activity">
          <X size={16} />
        </button>
      </div>
      <div className="fa-line">
        <span>
          {unread} unread · {queued} queued
        </span>
        <div style={{ display: 'flex' }}>
          {[7, 30].map((n) => (
            <button key={n} aria-pressed={range === n} onClick={() => setRange(n)}>
              {n} days
            </button>
          ))}
        </div>
      </div>
      <h2>{stats.total} marked read</h2>
      <small>
        {stats.active} active days in the last {range} days
      </small>
      <div className="feed-bars" aria-hidden="true">
        {stats.days.map((day) => (
          <i
            key={day.date}
            title={new Date(day.date).toLocaleDateString() + ' · ' + day.count}
            style={{ height: Math.max(2, (100 * day.count) / max) + '%', opacity: day.count ? 1 : 0.2 }}
          />
        ))}
      </div>
      <div className="fa-line">
        <small>{new Date(stats.days[0].date).toLocaleDateString()}</small>
        <small>Today</small>
      </div>
      <details>
        <summary>Daily breakdown</summary>
        {[...stats.days].reverse().map((day) => (
          <div className="fa-line" key={day.date}>
            <span>{new Date(day.date).toLocaleDateString()}</span>
            {day.count}
          </div>
        ))}
      </details>
      <small>
        Counts distinct public stories by their latest saved read mark, including bulk actions. Marking unread
        reverses a mark. Private newsletters are excluded.
      </small>
    </dialog>
  );
}
