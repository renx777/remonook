import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCheck,
  ChevronDown,
  Circle,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { bookmarksIn, bookmarkUrl, addBookmark, patchBookmark } from './bookmarks.mjs';
import type { Workspace } from './data-store';
import { changeFeed, getFeed, loadFeeds, type Entry, type Source } from './feed-store';
import { feedUrl, MAX_FEEDS, opmlAddresses, subscriptionsXml } from './feeds.mjs';
import './feeds.css';

const suggestions = [
  ['Hacker News', 'https://news.ycombinator.com/rss'],
  ['BBC Science', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
  ['The Verge', 'https://www.theverge.com/rss/index.xml'],
];
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const message = (e: unknown) => (e instanceof Error ? e.message : 'Unable to update feeds.');
type Props = {
  owner: string;
  doc: Workspace;
  disabled: boolean;
  onChange: (update: (doc: Workspace) => Workspace) => void;
  onOpen: (id: string) => void;
};
export default function Feeds({ owner, doc, disabled, onChange, onOpen }: Props) {
  const [sources, setSources] = useState<Source[]>([]),
    [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(''),
    [filter, setFilter] = useState('All'),
    [query, setQuery] = useState(''),
    [limit, setLimit] = useState(40);
  const [adding, setAdding] = useState(false),
    [input, setInput] = useState(''),
    [expanded, setExpanded] = useState('');
  const [progress, setProgress] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [remove, setRemove] = useState(false),
    [pending, setPending] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null),
    field = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null),
    busy = useRef(false);
  const selected = sources.find((s) => s.url === active);
  const saved = useMemo(
    () => new Map(bookmarksIn(doc).map((b) => [bookmarkUrl(b.url), b.id as string])),
    [doc.web.bookmarks],
  );
  const all = useMemo(
    () =>
      sources
        .flatMap((source) =>
          source.entries.map((item) => ({
            item,
            source,
            bookmarkKey: bookmarkUrl(item.url),
            searchText: (item.title + ' ' + item.summary + ' ' + source.title).toLowerCase(),
          })),
        )
        .sort((a, b) => b.item.date - a.item.date),
    [sources],
  );
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return all.filter(
      ({ item, source, bookmarkKey, searchText }) =>
        (!active || source.url === active) &&
        (filter === 'All' || (filter === 'Unread' ? !item.read : saved.has(bookmarkKey))) &&
        (!needle || searchText.includes(needle)),
    );
  }, [all, query, filter, saved, active]);
  function select(url: string) {
    setActive(url);
    setExpanded('');
    setLimit(40);
    setRemove(false);
    setFilter('All');
    setQuery('');
    setNotice('');
    setError('');
  }
  function replace(url: string, next?: Source) {
    setSources((prev) =>
      [...prev.filter((s) => s.url !== url), ...(next ? [next] : [])].sort((a, b) =>
        a.title.localeCompare(b.title),
      ),
    );
  }
  async function update(urls: string[], subscribe: boolean, signal = controller.current?.signal) {
    if (!signal || signal.aborted || busy.current || !urls.length) return;
    busy.current = true;
    setError('');
    setNotice('');
    let success = 0;
    const failures: string[] = [];
    try {
      for (const [i, url] of urls.entries()) {
        if (signal.aborted) return;
        setProgress(
          (subscribe ? 'Subscribing' : 'Refreshing') +
            (urls.length > 1 ? ' ' + (i + 1) + ' of ' + urls.length : '…'),
        );
        try {
          const source = await getFeed(owner, url, subscribe, signal);
          if (signal.aborted) return;
          if (source) {
            replace(source.url, source);
            success++;
            if (subscribe && urls.length === 1) select(source.url);
          }
        } catch (e) {
          if (signal.aborted) return;
          failures.push(new URL(url).hostname + ' — ' + message(e));
        }
      }
      if (success) {
        setNotice(
          subscribe
            ? success === 1
              ? 'Subscription updated.'
              : success + ' subscriptions updated.'
            : 'Refreshed ' + success + (success === 1 ? ' feed.' : ' feeds.'),
        );
        if (subscribe) {
          setAdding(false);
          setInput('');
          setPending([]);
        }
      }
      if (failures.length)
        setError(
          failures.slice(0, 2).join(' · ') +
            (failures.length > 2 ? ' and ' + (failures.length - 2) + ' more.' : ''),
        );
    } finally {
      busy.current = false;
      if (!signal.aborted) setProgress('');
    }
  }
  useEffect(() => {
    const task = new AbortController();
    controller.current = task;
    loadFeeds(owner)
      .then((list) => {
        if (task.signal.aborted) return;
        setSources(list.sort((a, b) => a.title.localeCompare(b.title)));
        setLoaded(true);
        if (navigator.onLine)
          void update(
            list.filter((s) => Date.now() - s.updated > 1800000).map((s) => s.url),
            false,
            task.signal,
          );
      })
      .catch(() => setError('Cannot load subscriptions. Check browser storage and reopen Feeds.'));
    return () => task.abort();
  }, [owner]);
  useEffect(() => {
    if (!notice || pending.length) return;
    const timer = window.setTimeout(() => setNotice(''), 3800);
    return () => window.clearTimeout(timer);
  }, [notice, pending.length]);
  useEffect(() => {
    if (adding) field.current?.focus();
  }, [adding]);
  function subscribe(value: string) {
    try {
      const url = feedUrl(value.trim());
      void update([url], true);
    } catch {
      setError('Use a public HTTPS website or feed URL without credentials.');
    }
  }
  async function edit(url: string, change: (s: Source) => Source | undefined) {
    try {
      const next = await changeFeed(owner, url, (s) => s && change(s));
      replace(url, next);
      if (!next) select('');
    } catch (e) {
      setError(message(e));
    }
  }
  function mark(source: Source, items: Entry[], read: boolean) {
    const urls = new Set(items.map((i) => i.url));
    void edit(source.url, (s) => ({
      ...s,
      entries: s.entries.map((e) => (urls.has(e.url) ? { ...e, read } : e)),
    }));
  }
  function save(item: Entry) {
    try {
      onChange((current) => {
        const result = addBookmark(current, item.url);
        return result.doc === current
          ? current
          : patchBookmark(result.doc, result.bookmark.id, { title: item.title });
      });
      setNotice('Saved to Bookmarks.');
    } catch (e) {
      setError(message(e));
    }
  }
  async function importFile(f: File) {
    try {
      if (f.size > 1000000) throw Error('Choose an OPML file under 1 MB.');
      const xml = await f.text();
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unsupported OPML file.');
      const { urls, skipped } = opmlAddresses(new DOMParser().parseFromString(xml, 'application/xml'));
      const fresh = urls.filter((url) => !sources.some((s) => s.url === url));
      const batch = fresh.slice(0, MAX_FEEDS - sources.length);
      setAdding(true);
      setPending(batch);
      setError('');
      setNotice(
        batch.length +
          ' new subscriptions. ' +
          (skipped + urls.length - batch.length) +
          ' skipped (duplicates, unsupported URLs or subscription limit).',
      );
    } catch (e) {
      setError(message(e));
    }
  }
  function exportFile() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([subscriptionsXml(sources)], { type: 'application/xml' }));
    link.download = 'RemoNook-feeds.opml';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  const unread = results.filter((r) => !r.item.read);
  const empty = !sources.length;
  return (
    <section className="rn-feeds" aria-label="Feeds">
      <div className="feeds-shell">
        <header>
          <div>
            <h1>Feeds</h1>
            <p>
              {empty
                ? 'A reading list from the sites you follow.'
                : all.filter((r) => !r.item.read).length +
                  ' unread · ' +
                  sources.length +
                  (sources.length === 1 ? ' subscription' : ' subscriptions')}
            </p>
          </div>
          <div className="feeds-actions">
            {!empty && (
              <button
                aria-label="Refresh feeds"
                title="Refresh feeds"
                disabled={!!progress}
                onClick={() =>
                  update(
                    (selected ? [selected] : sources).map((s) => s.url),
                    false,
                  )
                }
              >
                <RefreshCw size={17} />
              </button>
            )}
            {!empty && (
              <button
                className="feeds-primary"
                aria-expanded={adding}
                onClick={() => {
                  setAdding(!adding);
                  setPending([]);
                }}
              >
                <Plus size={17} />
                Add feed
              </button>
            )}
          </div>
        </header>
        {loaded && (adding || empty) && (
          <div className="feeds-add">
            <label htmlFor="feed-address">Follow a website, RSS or Atom feed</label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                subscribe(input);
              }}
            >
              <input
                id="feed-address"
                type="url"
                ref={field}
                required
                placeholder="https://example.com/feed.xml"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button className="feeds-primary" disabled={!!progress || sources.length >= MAX_FEEDS}>
                Subscribe
              </button>
            </form>
            <p>Public HTTPS links only. YouTube channel URLs with a channel ID also work.</p>
            {empty && (
              <div className="feeds-actions">
                <span>Try</span>
                {suggestions.map(([name, url]) => (
                  <button key={url} disabled={!!progress} onClick={() => subscribe(url)}>
                    <Plus size={14} />
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div className="feeds-actions">
              <input
                hidden
                ref={file}
                type="file"
                accept=".opml,.xml"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importFile(f);
                  e.target.value = '';
                }}
              />
              <button disabled={!!progress} onClick={() => file.current?.click()}>
                <Upload size={15} />
                Import OPML
              </button>
              {!empty && (
                <button onClick={exportFile}>
                  <Download size={15} />
                  Export OPML
                </button>
              )}
            </div>
            {!!pending.length && (
              <div>
                <p>{pending.map((url) => new URL(url).hostname).join(', ')}</p>
                <div className="feeds-actions">
                  <button
                    className="feeds-primary"
                    disabled={!!progress}
                    onClick={() => update(pending, true)}
                  >
                    Follow {pending.length}
                  </button>
                  <button onClick={() => setPending([])}>Cancel</button>
                </div>
              </div>
            )}
            <p>
              Subscriptions and read status stay on this device. Opening Feeds refreshes sources older than
              30 minutes. Up to {MAX_FEEDS} subscriptions and 80 recent articles each.
            </p>
          </div>
        )}
        <div role="status">{progress || notice || (!loaded && !error ? 'Loading subscriptions…' : '')}</div>
        {error && (
          <div role="alert">
            {error}
            <button aria-label="Dismiss" onClick={() => setError('')}>
              <X size={16} />
            </button>
          </div>
        )}
        {!empty && (
          <>
            <div className="feeds-tools">
              <div className="feeds-actions">
                {['All', 'Unread', 'Saved'].map((label) => (
                  <button
                    key={label}
                    aria-pressed={filter === label}
                    onClick={() => {
                      setFilter(label);
                      setLimit(40);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label>
                <Search size={16} />
                <input
                  aria-label="Search articles"
                  type="search"
                  placeholder="Search articles"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(40);
                  }}
                />
              </label>
            </div>
            <div className="feeds-body">
              <aside>
                <h2>Subscriptions</h2>
                <button aria-pressed={!active} onClick={() => select('')}>
                  <Rss size={15} />
                  All feeds
                </button>
                {sources.map((s) => (
                  <button
                    title={s.title}
                    key={s.url}
                    aria-pressed={active === s.url}
                    onClick={() => select(s.url)}
                  >
                    <span>{s.title}</span>
                    <small>{s.entries.filter((e) => !e.read).length || ''}</small>
                  </button>
                ))}
              </aside>
              <div className="feeds-results">
                <select aria-label="Subscription" value={active} onChange={(e) => select(e.target.value)}>
                  <option value="">All feeds</option>
                  {sources.map((s) => (
                    <option key={s.url} value={s.url}>
                      {s.title}
                    </option>
                  ))}
                </select>
                <div className="feeds-meta">
                  <span
                    title={
                      selected ? 'Last updated ' + new Date(selected.updated).toLocaleString() : undefined
                    }
                  >
                    {results.length} {results.length === 1 ? 'article' : 'articles'}
                    {selected
                      ? ' · ' +
                        new Date(selected.updated).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                  {unread.length > 0 && (
                    <button
                      onClick={() => {
                        for (const source of sources) {
                          const matches = unread.filter((r) => r.source === source).map((r) => r.item);
                          if (matches.length) mark(source, matches, true);
                        }
                      }}
                    >
                      <CheckCheck size={15} />
                      Mark {unread.length} read
                    </button>
                  )}
                  {selected && (
                    <button
                      aria-label="Unsubscribe"
                      title="Unsubscribe"
                      disabled={!!progress}
                      onClick={() => setRemove(true)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                {remove && selected && (
                  <div className="feeds-add">
                    <strong>Unsubscribe from {selected.title}?</strong>
                    <p>Cached entries will be removed. Your bookmarks stay.</p>
                    <div className="feeds-actions">
                      <button onClick={() => setRemove(false)}>Cancel</button>
                      <button disabled={!!progress} onClick={() => edit(selected.url, () => undefined)}>
                        Unsubscribe
                      </button>
                    </div>
                  </div>
                )}
                {!results.length && (
                  <p>
                    {query
                      ? 'No matching articles.'
                      : filter === 'Unread'
                        ? 'You’re all caught up.'
                        : filter === 'Saved'
                          ? 'Use the bookmark icon to save an article. Saved links stay in Bookmarks.'
                          : 'No recent articles in this feed.'}
                  </p>
                )}
                {results.slice(0, limit).map(({ source, item, bookmarkKey }) => {
                  const key = source.url + ' ' + item.url,
                    open = expanded === key,
                    id = saved.get(bookmarkKey);
                  const action = id ? 'Open in Bookmarks' : 'Save to Bookmarks',
                    status = item.read ? 'Mark unread' : 'Mark read';
                  return (
                    <article key={key} className={item.read ? 'is-read' : ''}>
                      <button
                        className="feeds-summary"
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? '' : key)}
                      >
                        <span>
                          {source.title}
                          {item.date ? ' · ' + date.format(item.date) : ''}
                        </span>
                        <strong>
                          {item.title} <ChevronDown size={14} />
                        </strong>
                        {!open && item.summary && <span className="feeds-excerpt">{item.summary}</span>}
                      </button>
                      <div className="feeds-actions">
                        <button
                          aria-label={status}
                          title={status}
                          onClick={() => mark(source, [item], !item.read)}
                        >
                          {item.read ? <Check size={16} /> : <Circle size={9} fill="currentColor" />}
                        </button>
                        <button
                          disabled={!id && disabled}
                          aria-label={action}
                          title={action}
                          onClick={() => (id ? onOpen(id) : save(item))}
                        >
                          {id ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                        </button>
                      </div>
                      {open && (
                        <div className="feeds-detail">
                          {item.summary && <p>{item.summary}</p>}
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href={item.url}
                            onClick={() => mark(source, [item], true)}
                          >
                            Read on {new URL(item.url).hostname} <ExternalLink size={14} />
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })}
                {limit < results.length && (
                  <button onClick={() => setLimit(limit + 40)}>Show more articles</button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
