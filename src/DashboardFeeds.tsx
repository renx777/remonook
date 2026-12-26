import { useMemo, useState } from 'react';
import { readingStats } from './feed-activity.mjs';
import { queueItems } from './feed-intelligence.mjs';
import { accountLocalKey } from './data-store';

const choices = [
  { kind: 'queue', title: 'Feed queue', description: 'See the next stories in your reading queue.' },
  {
    kind: 'activity',
    title: 'Feed activity',
    description: 'See how many stories you marked read this week.',
  },
] as const;
export type FeedDestination = 'activity' | 'queue';
export function useFeedWidgets(tab: string, enabled: boolean, query: string) {
  const [revision, refresh] = useState(0);
  const key = accountLocalKey('feed-widgets:' + tab);
  const visible = useMemo(
    () =>
      choices.filter((c) => {
        try {
          return enabled && localStorage.getItem(key + ':' + c.kind) === 'on';
        } catch {
          return false;
        }
      }),
    [key, enabled, revision],
  );
  function toggle(kind: FeedDestination, on: boolean) {
    try {
      if (on) localStorage.setItem(key + ':' + kind, 'on');
      else localStorage.removeItem(key + ':' + kind);
      refresh((n) => n + 1);
      return true;
    } catch {
      return false;
    }
  }
  return {
    visible,
    toggle,
    available: choices.filter(
      (c) =>
        enabled &&
        !visible.includes(c) &&
        (c.title + ' ' + c.description).toLowerCase().includes(query.toLowerCase().trim()),
    ),
  };
}

export function DashboardFeeds({
  library,
  open,
  visible,
  remove,
  today,
}: {
  library: Record<string, any>;
  open: (kind: FeedDestination) => void;
  visible: ReturnType<typeof useFeedWidgets>['visible'];
  remove: (kind: FeedDestination) => void;
  today: string;
}) {
  const stats = useMemo(() => readingStats(library, Date.now()), [library, today]);
  const queue = useMemo(() => queueItems(library), [library]);
  return (
    <div className="dash-feed-strip">
      {visible.map(({ kind, title }) => (
        <article key={kind} aria-label={title + ' widget'}>
          <button
            className="dash-quiet"
            aria-label={'Remove ' + title + ' widget'}
            onClick={() => remove(kind)}
          >
            ×
          </button>
          <button className="dash-feed-open" onClick={() => open(kind)}>
            <strong>{title} ↗</strong>
            {kind === 'queue' ? (
              <>
                <b>{queue.length} queued</b>
                <span>{queue[0]?.title || 'Choose stories in Feeds'}</span>
              </>
            ) : (
              <>
                <b>{stats.total} marked read</b>
                <span>{stats.active} active days in the last 7 days</span>
              </>
            )}
          </button>
        </article>
      ))}
    </div>
  );
}
