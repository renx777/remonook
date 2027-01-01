import {FeedActivity} from './FeedActivity';
import {ChartColumn} from 'lucide-react';
import { FeedAssist, type Story } from './FeedAssist';
import { publicStory } from './feed-ai.mjs';
import { Sparkles } from 'lucide-react';
import { Mail } from 'lucide-react';
import { NewsletterImport } from './NewsletterImport';
import { addLetter } from './newsletters.mjs';
import { localLetters, type Letter } from './feed-store';
import { FeedManager, SiteIcon } from './FeedManager';
import { type ImportRow } from './feed-store';
import { storyKey, editQueue, queueSources, groupStories, monitors } from './feed-intelligence.mjs';
import { Bell, ListPlus, ListChecks, ArrowUpToLine, Settings2, Pause } from 'lucide-react';
import { loadDownloads, storeDownload, type DownloadInfo } from './feed-store';
import { FeedGroupDialog } from './FeedGroupDialog';
import { loadGroups, type FeedGroup } from './feed-store';
import { Folder, FolderPlus, ListFilter, Pencil, ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
import { readingNotes, captureReadingNote } from './feed-notes.mjs';
import { feedTargets, sendFeedItem, studyPassage } from './feed-learning.mjs';
import { FeedReader } from './FeedReader';
import { useBackClose } from './back-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCheck,
  PanelLeft,
  LayoutGrid,
  Rows3,
  List,
  Newspaper,
  Image,
  Circle,
  Download,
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
import { forgetCache, getFeed, loadFeeds, type Entry, type Source } from './feed-store';
import {
  feedMatches,
  datedEntries,
  subscriptionUrl,
  MAX_FEEDS,
  opmlPlan,
  subscriptionsXml,
} from './feeds.mjs';
import {
  subscriptions,
  foldersOf,
  follow,
  unfollow,
  markRead,
  withRead,
  saveGroup,
  importFolders,
  configure,
  migrate,
} from './feed-sync.mjs';
import './feeds.css';
type Library = Record<string, any>;
const emptyLibrary: Library = {};

const layouts = { List: Rows3, Compact: List, Magazine: Newspaper, Grid: LayoutGrid };
const entryKey = (source: Source, item: Entry) => source.url + ' ' + item.url;
const unreadIn = (source: Source) => source.entries.filter((e) => !e.read).length;
function pref(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}
const suggestions = [
  ['Hacker News', 'https://news.ycombinator.com/rss'],
  ['BBC Science', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
  ['The Verge', 'https://www.theverge.com/rss/index.xml'],
];
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const message = (e: unknown) => (e instanceof Error ? e.message : 'Unable to update feeds.');
type Props = {
  initial?: 'queue'|'activity';
  consumed: (value:undefined)=>void;
  user: import('firebase/auth').User | null;
  onNotes: (id: string) => void;
  owner: string;
  doc: Workspace;
  disabled: boolean;
  onChange: (update: (doc: Workspace) => Workspace) => void;
  onOpen: (id: string) => void;
};
export default function Feeds({ initial,consumed,user, onNotes, owner, doc, disabled, onChange, onOpen }: Props) {
  const [activity,setActivity]=useState(initial==='activity');
  const initialQueue=useRef(initial==='queue');
  useEffect(()=>{consumed(undefined)},[consumed]);
  const [assist, setAssist] = useState<{ stories: Story[]; reader: boolean } | null>(null);
  const [cache, setSources] = useState<Source[]>([]),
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
    [pending, setPending] = useState<ImportRow[]>([]);
  const [managing, manage] = useState(false);
  const [ignored, ignore] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null),
    field = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null),
    busy = useRef(false);
  const settingsKey = owner + ':feed-view:';
  const [icons, setIcons] = useState(() => pref(settingsKey + 'icons', 'off') === 'on');
  const [autoRead, setAutoRead] = useState(() => pref(settingsKey + 'autoread', 'on') === 'on');
  const [layout, setLayout] = useState(() => pref(settingsKey + 'layout', 'List'));
  const [pictures, setPictures] = useState(() => pref(settingsKey + 'images', 'off') === 'on');
  const [rail, setRail] = useState(() => pref(settingsKey + 'rail', 'on') === 'on'),
    [focus, setFocus] = useState(false);
  const width = (key: string, fallback: number, min: number, max: number) => {
    const n = Number(pref(settingsKey + key, String(fallback)));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const [navWidth, setNavWidth] = useState(() => width('nav', 196, 145, 285)),
    [listWidth, setListWidth] = useState(() => width('list', 356, 265, 540));
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      localStorage.setItem(settingsKey + 'icons', icons ? 'on' : 'off');
      localStorage.setItem(settingsKey + 'layout', layout);
      localStorage.setItem(settingsKey + 'images', pictures ? 'on' : 'off');
      localStorage.setItem(settingsKey + 'autoread', autoRead ? 'on' : 'off');
      localStorage.setItem(settingsKey + 'rail', rail ? 'on' : 'off');
      localStorage.setItem(settingsKey + 'nav', String(Math.round(navWidth)));
      localStorage.setItem(settingsKey + 'list', String(Math.round(listWidth)));
    } catch {}
  }, [layout, pictures, settingsKey, icons, autoRead, rail, navWidth, listWidth]);
  const library: Library = doc.web.feedLibrary ?? emptyLibrary;
  const groups = useMemo<FeedGroup[]>(() => foldersOf(library), [library]);
  const sources = useMemo<Source[]>(() => subscriptions(library, cache), [library, cache]);
  function write(change: (current: Library) => Library) {
    if (disabled) throw Error('Saving is unavailable. Try again shortly.');
    onChange((current) => {
      const before = current.web.feedLibrary ?? emptyLibrary;
      const feedLibrary = change(before);
      return before === feedLibrary ? current : { ...current, web: { ...current.web, feedLibrary } };
    });
  }
  const retry = useRef(new Map<string, { at: number; delay: number }>());
  const [organize, setOrganize] = useState<FeedGroup | null>(null);
  const [days, setDays] = useState(0),
    [oldest, setOldest] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!days) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [days]);
  const group = groups.find((g) => g.id === active);
  const [localCopies, setDownloads] = useState<DownloadInfo[]>([]);
  const downloads = useMemo<DownloadInfo[]>(
    () => localCopies.map((d) => ({ ...d, item: withRead(library, d.item) })),
    [library, localCopies],
  );
  const [letters, setLetters] = useState<Letter[]>([]);
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState('');
  const newsletters = active === 'letters';
  const letterSources = useMemo<Source[]>(
    () =>
      letters.map((l) => ({
        url: 'letters',
        title: l.publisher,
        updated: l.date,
        entries: [
          {
            url: l.url,
            title: l.title,
            date: l.date,
            summary: l.body.slice(0, 400),
            letter: l.body,
            read: l.read,
          },
        ],
      })),
    [letters],
  );
  const offline = active === 'offline';
  const queue = active === 'queue',
    alerts = active === 'alerts';
  const [showCopies, setShowCopies] = useState(false);
  const copies = useMemo(() => new Map(downloads.map((d) => [d.item.url, d])), [downloads]);
  const offlineSources = useMemo(() => {
    const byUrl = new Map<string, Source>();
    for (const d of downloads) {
      const s: Source = byUrl.get(d.sourceUrl) ?? {
        url: d.sourceUrl,
        title: d.title,
        updated: d.savedAt,
        entries: [],
      };
      s.entries.push(d.item);
      byUrl.set(s.url, s);
    }
    return Array.from(byUrl.values());
  }, [downloads]);
  const selected = sources.find((s) => s.url === active);
  const saved = useMemo(
    () => new Map(bookmarksIn(doc).map((b) => [bookmarkUrl(b.url), b.id as string])),
    [doc.web.bookmarks],
  );
  function rows(sources: Source[], ordered = false) {
    return sources
      .flatMap((source) =>
        source.entries.map((item) => ({
          item,
          source,
          story: storyKey(item.url),
          bookmarkKey: item.letter ? item.url : bookmarkUrl(item.url),
          searchText: (item.title + ' ' + (item.letter || item.summary) + ' ' + source.title).toLowerCase(),
        })),
      )
      .sort((a, b) => (ordered ? 0 : b.item.date - a.item.date));
  }
  const all = useMemo(() => rows(sources), [sources]);
  const letterRows = useMemo(() => rows(letterSources), [letterSources]);
  const offlineRows = useMemo(() => rows(offlineSources), [offlineSources]);
  const queuedRows = useMemo(
    () => rows(queueSources(library, [...offlineRows, ...all]), true),
    [library, offlineRows, all],
  );
  const queued = useMemo(() => new Set(queuedRows.map((r) => r.story)), [queuedRows]);
  const watched = useMemo(() => {
    const match = monitors(groups);
    const hits = new Map<string, string[]>();
    for (const r of all) {
      const names = match(r);
      if (names.length && !r.item.read) hits.set(entryKey(r.source, r.item), names);
    }
    return hits;
  }, [all, groups]);
  const counts = useMemo(() => {
    const unread = all.filter((r) => !r.item.read);
    const count = (rows: typeof all) => (showCopies ? rows.length : new Set(rows.map((r) => r.story)).size);
    return {
      all: count(unread),
      alerts: count(unread.filter((r) => watched.has(entryKey(r.source, r.item)))),
      count,
    };
  }, [all, watched, showCopies]);
  const views = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          unread: counts.count(all.filter(feedMatches(g)).filter((r) => !r.item.read)),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [groups, all, counts],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = group ? feedMatches(group) : null;
    return datedEntries(
      (newsletters ? letterRows : queue ? queuedRows : offline ? offlineRows : all).filter(
        ({ item, source, bookmarkKey, searchText }) =>
          (matches
            ? matches({ source, searchText, item })
            : alerts
              ? watched.has(entryKey(source, item)) || entryKey(source, item) === expanded
              : newsletters || queue || offline || !active || source.url === active) &&
          // The open article stays listed after it is marked read, so the reader does not close under it.
          (filter === 'All' ||
            (filter === 'Unread'
              ? !item.read || entryKey(source, item) === expanded
              : saved.has(bookmarkKey))) &&
          (!needle || searchText.includes(needle)),
      ),
      days,
      !queue && oldest,
      now,
    ) as typeof all;
  }, [
    all,
    offline,
    offlineRows,
    newsletters,
    letterRows,
    query,
    filter,
    saved,
    active,
    group,
    days,
    oldest,
    now,
    queue,
    queuedRows,
    alerts,
    watched,
    expanded,
  ]);
  const stories = useMemo<Map<string, typeof all>>(() => groupStories(filtered), [filtered]);
  const results = useMemo(
    () =>
      showCopies
        ? filtered
        : Array.from(
            stories.values(),
            (copies) =>
              copies.find((r) => entryKey(r.source, r.item) === expanded) ||
              copies.find((r) => !r.item.read) ||
              copies[0],
          ),
    [filtered, stories, showCopies, expanded],
  );
  function openAssist(first?: Story) {
    const picks = first ? [first] : [];
    for (const [key, copies] of stories) {
      if (first && key === current?.story) continue;
      const story = publicStory(copies[0].item, null);
      if (story) picks.push(story);
      if (picks.length >= 30) break;
    }
    if (picks.length) setAssist({ stories: picks, reader: !!first });
  }
  function queueAction(source: Source, item: Entry, action: 'first' | 'remove' | 'add') {
    try {
      write((lib) => editQueue(lib, source, item, action));
      if (action === 'remove' && queue && expanded === entryKey(source, item)) setExpanded('');
      if (action === 'first') shell.current?.querySelector('.feeds-results')?.scrollTo({ top: 0 });
      setNotice(
        action === 'first'
          ? 'Moved to front.'
          : action === 'add'
            ? 'Added to reading queue.'
            : 'Removed from reading queue.',
      );
    } catch (e) {
      setError(message(e));
    }
  }
  const at = results.findIndex((r) => entryKey(r.source, r.item) === expanded),
    current = results[at];
  const bookId = current ? saved.get(current.bookmarkKey) : undefined;
  const rootId = bookId && doc.web.bookmarkNoteRoots?.[bookId];
  const targets = useMemo(
    () => (current ? feedTargets(doc, bookId, current.item.url) : null),
    [current, bookId, doc.tables.bullets, doc.web.bookmarkSources],
  );
  const articleNotes = useMemo(
    () => readingNotes(doc, bookId),
    [bookId, doc.tables.bullets, doc.web.bookmarkSources],
  );
  function choose(index: number) {
    const r = results[index];
    if (!r) return;
    setLimit((n) => Math.max(n, index + 1));
    setExpanded(entryKey(r.source, r.item));
  }
  function back() {
    setFocus(false);
    setExpanded('');
    requestAnimationFrame(() =>
      shell.current?.querySelectorAll<HTMLButtonElement>('.feeds-summary')[at]?.focus(),
    );
  }
  useBackClose(!!current, () => (focus ? setFocus(false) : back()));
  // Mark each article read once when it opens. Marking it unread again while reading is respected.
  const autoMarked = useRef('');
  useEffect(() => {
    if (!expanded) autoMarked.current = '';
    if (!current || autoMarked.current === expanded) return;
    autoMarked.current = expanded;
    if (autoRead && !disabled && !current.item.read) mark([current.item], true);
  }, [expanded, current, autoRead, disabled]);
  // Forget a selection that left the results, so it cannot reopen by itself later.
  useEffect(() => {
    if (loaded && expanded && !current) setExpanded('');
  }, [loaded, expanded, current]);
  useEffect(() => {
    if (!current) {
      setFocus(false);
      return;
    }
    shell.current?.querySelector('.feeds-current')?.scrollIntoView({ block: 'nearest' });
  }, [expanded, at]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey ||
        adding ||
        remove ||
        document.querySelector('[role="dialog"],dialog[open]') ||
        (e.target as HTMLElement)?.closest?.('input,select,textarea,[contenteditable=true]')
      )
        return;
      switch (e.key.toLowerCase()) {
        case 'j':
          choose(at + 1);
          break;
        case 'k':
          choose(at - 1);
          break;
        case 'm':
          if (current && !e.repeat) mark([current.item], !current.item.read);
          break;
        case 's':
          if (current && !current.item.letter && !disabled && !saved.has(current.bookmarkKey) && !e.repeat)
            save(current.item);
          break;
        case 'escape':
          if (!current) return;
          focus ? setFocus(false) : back();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function divider(nav: boolean) {
    const size = nav ? navWidth : listWidth,
      min = nav ? 145 : 265,
      max = nav ? 285 : 540;
    const resize = (v: number) => (nav ? setNavWidth : setListWidth)(Math.min(max, Math.max(min, v)));
    return (
      <div
        className={nav ? 'feeds-div feeds-nav-div' : 'feeds-div feeds-read-div'}
        role="separator"
        aria-orientation="vertical"
        aria-label={nav ? 'Resize subscriptions' : 'Resize articles'}
        tabIndex={0}
        aria-valuenow={Math.round(size)}
        aria-valuemin={min}
        aria-valuemax={max}
        onKeyDown={(e) => {
          if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
            e.preventDefault();
            resize(size + (e.key === 'ArrowRight' ? 15 : -15));
          }
        }}
        onDoubleClick={() => resize(nav ? 196 : 356)}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(e.clientX - e.currentTarget.previousElementSibling!.getBoundingClientRect().left);
        }}
      />
    );
  }
  function select(url: string) {
    setActive(url);
    setDeleting('');
    setExpanded('');
    setLimit(40);
    setRemove(false);
    // Keep All, Unread or Saved across subscriptions. Saved does not apply to newsletters.
    if (url === 'letters') setFilter((f) => (f === 'Saved' ? 'All' : f));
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
  async function update(
    urls: string[],
    subscribe: boolean,
    signal = controller.current?.signal,
    plan?: ImportRow[],
  ) {
    if (!signal || signal.aborted || busy.current || (!urls.length && !plan?.length)) return;
    busy.current = true;
    setError('');
    setNotice('');
    let success = 0,
      added = '';
    const failures: string[] = [];
    const imported = plan?.filter((r) => sources.some((s) => s.url === r.url)) || [];
    try {
      let next = 0,
        done = 0;
      const show = () =>
        setProgress(
          (subscribe ? 'Subscribing' : 'Refreshing') +
            (urls.length > 1 ? ' ' + Math.min(urls.length, done + 1) + ' of ' + urls.length : '…'),
        );
      // Refresh up to four publishers at once. Subscriptions stay sequential for the subscription limit.
      const worker = async () => {
        while (next < urls.length && !signal.aborted) {
          const url = urls[next++];
          show();
          await one(url);
          done++;
        }
      };
      const one = async (url: string) => {
        try {
          const row = plan?.find((r) => r.url === url);
          const source = await getFeed(owner, url, subscribe, signal, row?.title);
          if (signal.aborted) return;
          if (source) {
            if (subscribe) write((lib) => follow(lib, source));
            retry.current.delete(url);
            replace(source.url, source);
            success++;
            if (row) imported.push({ ...row, url: source.url });
            if (subscribe && !plan && urls.length === 1) {
              select(source.url);
              added = source.title;
            }
          }
        } catch (e) {
          if (signal.aborted) return;
          if (!subscribe) {
            const delay = Math.min((retry.current.get(url)?.delay || 30000) * 2, 1800000);
            retry.current.set(url, { delay, at: Date.now() + delay });
          }
          failures.push(new URL(url).hostname + ' — ' + message(e));
        }
      };
      await Promise.all(Array.from({ length: subscribe ? 1 : Math.min(4, urls.length) }, worker));
      if (signal.aborted) return;
      if (plan && imported.length) {
        try {
          const skipped = new Set<string>();
          write((lib) => importFolders(lib, imported, skipped));
          if (skipped.size)
            failures.push('Folder name conflicts or folder limit: ' + [...skipped].join(', '));
        } catch {
          failures.push('Could not merge folders. Import the file again to retry.');
        }
        setNotice(success + ' new · ' + (imported.length - success) + ' existing subscriptions matched.');
        setPending([]);
        setAdding(false);
        setInput('');
      } else if (success) {
        setNotice(
          subscribe
            ? added
              ? 'Subscribed to ' + added + '.'
              : success === 1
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
    if (disabled) return;
    const task = new AbortController();
    controller.current = task;
    Promise.all([loadFeeds(owner), loadGroups(owner), loadDownloads(owner), localLetters(owner)])
      .then(([list, folders, cached, issues]) => {
        if (task.signal.aborted) return;
        setSources(list.sort((a, b) => a.title.localeCompare(b.title)));
        write((lib) => migrate(lib, list, folders, cached, doc.web.deviceId));
        setDownloads(cached);
        setLetters(issues);
        if (!list.length && !cached.length && issues.length) setActive('letters');
        if ((!navigator.onLine || !list.length) && cached.length) setActive('offline');
        if(initialQueue.current){setActive('queue');initialQueue.current=false}
        setLoaded(true);
      })
      .catch(() => setError('Cannot load subscriptions. Check browser storage and reopen Feeds.'));
    return () => task.abort();
  }, [owner, disabled]);
  // Read the latest subscriptions from refs so a refresh does not restart these timers.
  const latest = useRef({ sources, update });
  latest.current = { sources, update };
  useEffect(() => {
    if (!loaded || disabled) return;
    function refresh() {
      if (!navigator.onLine || document.hidden || busy.current) return;
      const time = Date.now();
      void latest.current.update(
        latest.current.sources
          .filter(
            (s) =>
              !s.paused &&
              (retry.current.has(s.url) ? retry.current.get(s.url)!.at <= time : time - s.updated > 1800000),
          )
          .map((s) => s.url),
        false,
      );
    }
    function reconnect() {
      for (const r of retry.current.values()) r.at = 0;
      refresh();
    }
    const timer = setInterval(refresh, 30000);
    const start = setTimeout(refresh, 100);
    window.addEventListener('online', reconnect);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      window.removeEventListener('online', reconnect);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loaded, disabled]);
  useEffect(() => {
    if (!loaded) return;
    if (active && !['offline', 'queue', 'alerts', 'letters'].includes(active) && !selected && !group)
      select('');
    for (const s of cache)
      if (library['s:' + s.url]?.deleted) {
        replace(s.url);
        void forgetCache(owner, s.url).catch(() => setError('Could not clear cached feed.'));
      }
  }, [loaded, active, selected, group, cache, library, owner]);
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
      const url = subscriptionUrl(value.trim());
      void update([url], true);
    } catch {
      setError('Use a public HTTPS website or feed URL without credentials.');
    }
  }
  function unsubscribe(url: string) {
    try {
      write((lib) => unfollow(lib, url));
      retry.current.delete(url);
      select(sources.length === 1 && downloads.length ? 'offline' : '');
    } catch (e) {
      setError(message(e));
    }
  }
  function mark(items: Entry[], read: boolean) {
    if (newsletters) {
      const ids = new Set(items.map((i) => i.url));
      void localLetters(owner, (list) => list.map((l) => (ids.has(l.url) ? { ...l, read } : l)))
        .then(setLetters)
        .catch((e) => setError(message(e)));
      return;
    }
    try {
      const changed = showCopies
        ? items
        : items.flatMap((item) => stories.get(storyKey(item.url))?.map((r) => r.item) ?? [item]);
      write((lib) => markRead(lib, changed, read));
    } catch (e) {
      setError(message(e));
    }
  }
  function save(item: Entry) {
    if (item.letter) return;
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
    setPending([]);
    ignore([]);
    setNotice('');
    try {
      if (f.size > 1000000) throw Error('Choose an OPML file under 1 MB.');
      const xml = await f.text();
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Unsupported OPML file.');
      const { rows, skipped } = opmlPlan(new DOMParser().parseFromString(xml, 'application/xml')) as {
        rows: ImportRow[];
        skipped: number;
      };
      const known = new Set(sources.map((s) => s.url));
      const existing = rows.filter((r) => known.has(r.url));
      const fresh = rows.filter((r) => !known.has(r.url));
      ignore(fresh.slice(MAX_FEEDS - sources.length).map((r) => r.url));
      setAdding(true);
      setPending([...existing, ...fresh]);
      setError('');
      setNotice(fresh.length + ' new · ' + existing.length + ' existing · ' + skipped + ' unsupported.');
    } catch (e) {
      setError(message(e));
    }
  }
  function exportFile() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([subscriptionsXml(sources, groups)], { type: 'application/xml' }),
    );
    link.download = 'RemoNook-feeds.opml';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  const unread = results.filter((r) => !r.item.read);
  const empty = !sources.length && !downloads.length && !queuedRows.length && !letters.length;
  const excluded = new Set(ignored);
  const plan = pending.filter((row) => !excluded.has(row.url));
  const newUrls = plan.filter((r) => !sources.some((s) => s.url === r.url)).map((r) => r.url);
  const remaining = MAX_FEEDS - sources.length;
  return (
    <section className="rn-feeds" aria-label="Feeds">
      <div
        ref={shell}
        className={[
          'feeds-shell',
          !empty ? 'has-feeds' : '',
          current ? 'has-reader' : '',
          current && focus ? 'is-focused' : '',
          rail ? '' : 'rail-hidden',
          adding ? 'adding' : '',
        ].join(' ')}
        style={{ '--feed-nav': navWidth + 'px', '--feed-list': listWidth + 'px' } as React.CSSProperties}
      >
        {activity && <FeedActivity library={library} unread={counts.all} queued={queuedRows.length} close={()=>setActivity(false)}/>}
        {assist && <FeedAssist {...assist} user={user} close={() => setAssist(null)} />}
        <header>
          <div>
            <h1>Feeds</h1>
            <p>
              {empty
                ? 'A reading list from the sites you follow.'
                : newsletters
                  ? letters.length + ' issues · On this device'
                  : offline
                    ? downloads.length +
                      ' offline · ' +
                      Math.max(0.01, downloads.reduce((n, d) => n + d.bytes, 0) / 1024 / 1024).toFixed(2) +
                      ' MB on this device'
                    : counts.all +
                      ' unread · ' +
                      sources.length +
                      (sources.length === 1 ? ' subscription' : ' subscriptions')}
            </p>
          </div>
          <div className="feeds-actions">
            <button title="Feed activity" aria-label="Feed activity" onClick={()=>setActivity(true)}><ChartColumn size={17}/></button>
            {!newsletters && results.length > 0 && (
              <button
                title="AI briefing and comparison"
                aria-label="AI briefing and comparison"
                onClick={() => openAssist()}
              >
                <Sparkles size={17} />
              </button>
            )}
            {sources.length > 0 && (
              <button
                title="Manage subscriptions"
                aria-label="Manage subscriptions"
                onClick={() => manage(true)}
              >
                <Settings2 size={17} />
              </button>
            )}
            {!newsletters && !offline && !queue && sources.length > 0 && (
              <button
                aria-label="Refresh feeds"
                title="Refresh feeds"
                disabled={!!progress}
                onClick={() =>
                  update(
                    (selected
                      ? [selected]
                      : group && !group.smart
                        ? sources.filter((s) => group.urls.includes(s.url))
                        : sources
                    ).map((s) => s.url),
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
        {importing && (
          <NewsletterImport
            doc={doc}
            close={() => setImporting(false)}
            save={async (issue) => {
              const updated = await localLetters(owner, (list) => addLetter(list, issue));
              setLetters(updated);
              setAdding(false);
              setImporting(false);
              select('letters');
              setDays(0);
              setNotice('Newsletter imported on this device.');
            }}
          />
        )}
        {managing && (
          <FeedManager
            sources={sources}
            groups={groups}
            icons={icons}
            setIcons={setIcons}
            autoRead={autoRead}
            setAutoRead={setAutoRead}
            close={() => manage(false)}
            unsubscribe={(url) => {
              manage(false);
              setAdding(false);
              setFocus(false);
              select(url);
              setRemove(true);
            }}
            save={async (url, name, paused, folders) => {
              const source = sources.find((s) => s.url === url);
              if (!source) throw Error('Subscription no longer available.');
              write((lib) => configure(lib, source, name, paused, folders, groups));
              setNotice('Subscription updated.');
            }}
          />
        )}
        {loaded && (adding || empty) && (
          <div className="feeds-add">
            <label htmlFor="feed-address">Follow a website, RSS, Atom or JSON Feed</label>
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
            <p>
              Public HTTPS only. Paste a Substack publication, Medium profile, GitHub repository or YouTube
              channel ID link.
            </p>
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
              <button type="button" disabled={!!progress} onClick={() => setImporting(true)}>
                <Mail size={16} />
                Import newsletter
              </button>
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
                <fieldset className="fm-preview" disabled={!!progress}>
                  <legend>Review subscriptions</legend>
                  <small>
                    {newUrls.length} new selected · {remaining} available slots
                  </small>
                  {pending.map((row) => (
                    <label key={row.url}>
                      <input
                        type="checkbox"
                        checked={!excluded.has(row.url)}
                        onChange={(e) =>
                          ignore(
                            e.target.checked ? ignored.filter((u) => u !== row.url) : [...ignored, row.url],
                          )
                        }
                      />
                      <span>
                        {row.title || new URL(row.url).hostname}
                        {sources.some((s) => s.url === row.url) ? ' · Existing' : ''}
                        <small>
                          {row.url}
                          {row.folders.length ? ' · ' + row.folders.join(', ') : ''}
                        </small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <div className="feeds-actions">
                  <button
                    className="feeds-primary"
                    disabled={!!progress || !plan.length || newUrls.length > remaining}
                    onClick={() => void update(newUrls, true, undefined, plan)}
                  >
                    Import {plan.length}
                  </button>
                  <button disabled={!!progress} onClick={() => setPending([])}>
                    Cancel
                  </button>
                  {newUrls.length > remaining && (
                    <small>Deselect {newUrls.length - remaining} new subscriptions to continue.</small>
                  )}
                </div>
              </div>
            )}
            <p>
              Subscriptions, folders and read status sync when signed in. Downloads stay on this device. Feeds
              refresh every 30 minutes while open. Up to {MAX_FEEDS} subscriptions and 80 recent articles
              each.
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
            {organize && (
              <FeedGroupDialog
                initial={organize}
                sources={sources}
                rows={all}
                close={() => setOrganize(null)}
                commit={async (draft, remove) => {
                  write((lib) => saveGroup(lib, draft, remove, organize));
                  setOrganize(null);
                  setDays(0);
                  select(remove ? '' : draft.id);
                }}
              />
            )}
            <div className="feeds-tools">
              <button
                className="feeds-rail-toggle"
                title="Subscriptions"
                aria-label="Show subscriptions"
                aria-pressed={rail}
                onClick={() => setRail(!rail)}
              >
                <PanelLeft size={17} />
              </button>
              <div className="feeds-actions">
                {(newsletters ? ['All', 'Unread'] : ['All', 'Unread', 'Saved']).map((label) => (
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
              <div className="feeds-actions feeds-layouts">
                {Object.entries(layouts).map(([name, Symbol]) => (
                  <button
                    key={name}
                    aria-pressed={layout === name}
                    title={name}
                    aria-label={name + ' layout'}
                    onClick={() => setLayout(name)}
                  >
                    <Symbol size={16} />
                  </button>
                ))}
                <button
                  title="Load thumbnails from publishers"
                  aria-label="Load thumbnails from publishers"
                  aria-pressed={pictures}
                  onClick={() => setPictures(!pictures)}
                >
                  <Image size={16} />
                </button>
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
                <button aria-pressed={!active} onClick={() => select('')}>
                  <Rss size={15} />
                  All feeds
                </button>
                <button aria-pressed={newsletters} onClick={() => select('letters')}>
                  <Mail size={15} />
                  Newsletters<small>{letters.filter((l) => !l.read).length || ''}</small>
                </button>
                <button aria-pressed={queue} onClick={() => select('queue')}>
                  <ListChecks size={15} /> Reading queue<small>{queuedRows.length || ''}</small>
                </button>
                <button aria-pressed={alerts} onClick={() => select('alerts')}>
                  <Bell size={15} /> Keyword alerts<small>{counts.alerts || ''}</small>
                </button>
                {downloads.length > 0 && (
                  <button aria-pressed={offline} onClick={() => select('offline')}>
                    <Download size={15} />
                    Offline<small>{downloads.length}</small>
                  </button>
                )}
                {views.map((v) => (
                  <button
                    title={v.name}
                    key={v.id}
                    aria-pressed={v.id === active}
                    onClick={() => select(v.id)}
                  >
                    {v.smart && v.monitor ? (
                      <Bell size={15} />
                    ) : v.smart ? (
                      <ListFilter size={15} />
                    ) : (
                      <Folder size={15} />
                    )}
                    <span>{v.name}</span>
                    <small>{v.unread || ''}</small>
                  </button>
                ))}
                <h2>Subscriptions</h2>
                {sources.map((s) => (
                  <button
                    title={s.title}
                    key={s.url}
                    aria-pressed={active === s.url}
                    onClick={() => select(s.url)}
                  >
                    <SiteIcon source={s} enabled={icons} />
                    <span>{s.title}</span>
                    {s.paused && <Pause size={12} aria-label="Paused" />}
                    <small>{unreadIn(s) || ''}</small>
                  </button>
                ))}
              </aside>
              {divider(true)}
              <div className="feeds-results">
                <select aria-label="Subscription" value={active} onChange={(e) => select(e.target.value)}>
                  <option value="">All feeds{counts.all ? ' (' + counts.all + ')' : ''}</option>
                  <option value="letters">Newsletters ({letters.length})</option>
                  <option value="queue">Reading queue ({queuedRows.length})</option>
                  <option value="alerts">Keyword alerts ({counts.alerts})</option>
                  {downloads.length > 0 && <option value="offline">Offline</option>}
                  {views.length > 0 && (
                    <optgroup label="Folders and smart feeds">
                      {views.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                          {v.unread ? ' (' + v.unread + ')' : ''}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {sources.map((s) => (
                    <option key={s.url} value={s.url}>
                      {s.title}
                      {unreadIn(s) ? ' (' + unreadIn(s) + ')' : ''}
                    </option>
                  ))}
                </select>
                <div className="feed-sort">
                  {newsletters ? (
                    <button
                      title="Import newsletter"
                      aria-label="Import newsletter"
                      onClick={() => setImporting(true)}
                    >
                      <Mail size={16} /> Import
                    </button>
                  ) : (
                    <button
                      aria-label="New folder or smart feed"
                      title="New folder or smart feed"
                      onClick={() =>
                        setOrganize({
                          id: '',
                          name: '',
                          smart: alerts || !!query.trim(),
                          monitor: alerts,
                          include: query.slice(0, 240),
                          exclude: '',
                          urls: selected ? [selected.url] : [],
                        })
                      }
                    >
                      <FolderPlus size={16} />
                    </button>
                  )}
                  {group && (
                    <button
                      aria-label="Edit feed group"
                      title={'Edit ' + group.name}
                      onClick={() => setOrganize(group)}
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  <select
                    aria-label="Publication date"
                    value={days}
                    onChange={(e) => {
                      setDays(Number(e.target.value));
                      setLimit(40);
                      setExpanded('');
                    }}
                  >
                    <option value="0">Any time</option>
                    <option value="1">Last 24 hours</option>
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                  </select>
                  {!queue && (
                    <button title="Reverse publication order" onClick={() => setOldest(!oldest)}>
                      {oldest ? <ArrowUpWideNarrow size={15} /> : <ArrowDownWideNarrow size={15} />}
                      {oldest ? 'Oldest' : 'Newest'}
                    </button>
                  )}
                  {filtered.length > stories.size && (
                    <button aria-pressed={showCopies} onClick={() => setShowCopies(!showCopies)}>
                      {showCopies ? 'Group duplicates' : 'Show duplicates'} ({filtered.length - stories.size})
                    </button>
                  )}
                </div>
                <div className="feeds-meta">
                  <span
                    title={
                      selected?.updated
                        ? 'Last updated ' + new Date(selected.updated).toLocaleString()
                        : undefined
                    }
                  >
                    {results.length} {results.length === 1 ? 'article' : 'articles'}
                    {selected?.updated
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
                        mark(
                          unread.map((r) => r.item),
                          true,
                        );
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
                    <p>Cached entries will be removed. Downloads, bookmarks and notes stay.</p>
                    <div className="feeds-actions">
                      <button onClick={() => setRemove(false)}>Cancel</button>
                      <button disabled={!!progress} onClick={() => unsubscribe(selected.url)}>
                        Unsubscribe
                      </button>
                    </div>
                  </div>
                )}
                {alerts && (
                  <div className="feed-watch">
                    <span>Unread matches from monitored smart feeds</span>
                    <button
                      onClick={() =>
                        setOrganize({
                          id: '',
                          name: '',
                          include: query.slice(0, 240),
                          exclude: '',
                          smart: true,
                          monitor: true,
                          urls: [],
                        })
                      }
                    >
                      <Bell size={14} /> Monitor keywords
                    </button>
                  </div>
                )}
                {deleting && newsletters && (
                  <div className="feeds-add">
                    <strong>Remove this newsletter from this device?</strong>
                    <p>{letters.find((l) => l.url === deleting)?.title}</p>
                    <div className="feeds-actions">
                      <button onClick={() => setDeleting('')}>Cancel</button>
                      <button
                        onClick={async () => {
                          try {
                            const next = await localLetters(owner, (list) =>
                              list.filter((l) => l.url !== deleting),
                            );
                            setLetters(next);
                            setDeleting('');
                            setExpanded('');
                            setNotice('Newsletter removed.');
                          } catch (e) {
                            setError(message(e));
                          }
                        }}
                      >
                        Remove issue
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
                          : queue
                            ? 'Use Add to reading queue on a story to read it later.'
                            : alerts
                              ? 'No unread keyword matches.'
                              : newsletters
                                ? 'Import a newsletter from a file, Inbox or pasted text.'
                                : 'No recent articles in this feed.'}
                  </p>
                )}
                <div className="feeds-entries" data-layout={layout}>
                  {results.slice(0, limit).map(({ source, item, bookmarkKey, story }) => {
                    const key = entryKey(source, item),
                      inQueue = queued.has(story),
                      variants = stories.get(story) || [],
                      open = expanded === key,
                      id = saved.get(bookmarkKey);
                    const action = id ? 'Open in Bookmarks' : 'Save to Bookmarks',
                      status = item.read ? 'Mark unread' : 'Mark read';
                    return (
                      <article
                        key={key}
                        className={(item.read ? 'is-read ' : '') + (open ? 'feeds-current' : '')}
                        onTouchStart={(e) => {
                          e.currentTarget.dataset.start =
                            e.touches.length === 1 && e.touches[0].clientX > 40
                              ? [e.touches[0].clientX, e.touches[0].clientY].join(',')
                              : '';
                        }}
                        onTouchEnd={(e) => {
                          const [x, y] = (e.currentTarget.dataset.start || '').split(',').map(Number);
                          const dx = e.changedTouches[0].clientX - x;
                          if (Math.abs(dx) > Math.max(80, Math.abs(e.changedTouches[0].clientY - y) * 2)) {
                            if (dx < 0) mark([item], !item.read);
                            else if (!id && !disabled) save(item);
                          }
                        }}
                      >
                        <button
                          className="feeds-summary"
                          aria-expanded={open}
                          onClick={() => setExpanded(open ? '' : key)}
                        >
                          {!offline && pictures && item.thumbnail && layout !== 'Compact' && (
                            <img
                              alt=""
                              key={item.thumbnail}
                              src={item.thumbnail}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => (e.currentTarget.hidden = true)}
                            />
                          )}
                          <span>
                            {copies.has(item.url) && <Download size={12} aria-label="Available offline" />}{' '}
                            {!newsletters && !offline && icons && (
                              <SiteIcon key={source.url} source={source} enabled={icons} />
                            )}{' '}
                            {source.title}
                            {item.date ? ' · ' + date.format(item.date) : ''}
                          </span>
                          <strong>{item.title}</strong>
                          {!showCopies && variants.length > 1 && (
                            <span className="feed-match">
                              {variants.length} copies ·{' '}
                              {[...new Set(variants.map((r) => r.source.title))].join(', ')}
                            </span>
                          )}
                          {watched.has(key) && (
                            <span className="feed-match">
                              <Bell size={12} /> {watched.get(key)?.join(' · ')}
                            </span>
                          )}
                          {!open && item.summary && <span className="feeds-excerpt">{item.summary}</span>}
                        </button>
                        <div className="feeds-actions">
                          {newsletters ? (
                            <button
                              title="Remove newsletter"
                              aria-label="Remove newsletter"
                              onClick={() => setDeleting(item.url)}
                            >
                              <Trash2 size={16} />
                            </button>
                          ) : (
                            <button
                              disabled={disabled}
                              title={inQueue ? 'Remove from reading queue' : 'Add to reading queue'}
                              aria-label={inQueue ? 'Remove from reading queue' : 'Add to reading queue'}
                              aria-pressed={inQueue}
                              onClick={() => queueAction(source, item, inQueue ? 'remove' : 'add')}
                            >
                              {inQueue ? <ListChecks size={16} /> : <ListPlus size={16} />}
                            </button>
                          )}
                          {queue && queuedRows[0]?.item.url !== item.url && (
                            <button
                              disabled={disabled}
                              aria-label="Move to front"
                              title="Move to front"
                              onClick={() => queueAction(source, item, 'first')}
                            >
                              <ArrowUpToLine size={16} />
                            </button>
                          )}
                          <button aria-label={status} title={status} onClick={() => mark([item], !item.read)}>
                            {item.read ? <Check size={16} /> : <Circle size={9} fill="currentColor" />}
                          </button>
                          {!newsletters && (
                            <button
                              disabled={!id && disabled}
                              aria-label={action}
                              title={action}
                              onClick={() => (id ? onOpen(id) : save(item))}
                            >
                              {id ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
                {limit < results.length && (
                  <button onClick={() => setLimit(limit + 40)}>Show more articles</button>
                )}
              </div>
              {current && (
                <>
                  {divider(false)}
                  <FeedReader
                    assist={openAssist}
                    key={expanded}
                    notes={articleNotes}
                    targets={targets!}
                    send={(action) => {
                      let id = '';
                      onChange((before) => {
                        const result = sendFeedItem(
                          before,
                          current.item,
                          current.source.publisher || current.source.title,
                          action,
                        );
                        id = result.id;
                        return result.doc;
                      });
                      if (action !== 'pin' && id) onNotes(id);
                    }}
                    addCard={(question, answer) =>
                      onChange((before) => studyPassage(before, current.item, question, answer))
                    }
                    openNotes={
                      rootId && doc.tables.bullets.some((n) => n.id === rootId)
                        ? () => onNotes(rootId)
                        : undefined
                    }
                    saveNote={(quote, text) =>
                      onChange((doc) => captureReadingNote(doc, current.item, quote, text))
                    }
                    download={copies.get(current.item.url)}
                    changeDownload={async (article) => {
                      const updated = await storeDownload(owner, current.source, current.item, article);
                      setDownloads(updated);
                      if (!article && offline) {
                        setExpanded('');
                        setFocus(false);
                        if (!updated.length) select('');
                      }
                    }}
                    owner={owner}
                    item={current.item}
                    source={current.source.title}
                    saved={saved.has(current.bookmarkKey)}
                    disabled={disabled}
                    focus={focus}
                    close={back}
                    toggleFocus={() => setFocus(!focus)}
                    previous={at > 0 ? () => choose(at - 1) : undefined}
                    next={at + 1 < results.length ? () => choose(at + 1) : undefined}
                    mark={(read) => mark([current.item], read)}
                    save={() => {
                      const id = saved.get(current.bookmarkKey);
                      if (id) onOpen(id);
                      else save(current.item);
                    }}
                  />
                </>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
