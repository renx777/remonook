import { requestFeed } from './feed-request';
import {FeedListen} from './FeedListen';
import { Sparkles } from 'lucide-react';
import { publicStory } from './feed-ai.mjs';
import { letterArticle } from './newsletters.mjs';
import { FeedNotes, type ReadingNote } from './FeedNotes';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FileText,
  Pin,
  Play,
  CheckCircle,
  Download,
  RefreshCw,
  Trash2,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Circle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  Type,
} from 'lucide-react';
import { readProgress, writeProgress, progressLabel } from './bookmark-progress';
import { readerPreferences } from './reader-preferences';
import { readableArticle } from './feeds.mjs';

import { type Entry, readDownload, type DownloadInfo, type TextArticle } from './feed-store';

async function requestText(url: string, signal: AbortSignal): Promise<TextArticle> {
  const r = await requestFeed(url, signal, { article: true });
  if (!r.ok) throw Error('Full text unavailable.');
  const data = await r.json();
  if (!readableArticle(data)) throw Error('Full text unavailable.');
  return data;
}
type Props = {
  assist: (story: import('./FeedAssist').Story) => void;
  targets: ReturnType<typeof import('./feed-learning.mjs').feedTargets>;
  send: (action: 'page' | 'pin' | 'video') => void;
  addCard: (question: string, answer: string) => void;
  download?: DownloadInfo;
  changeDownload: (article: TextArticle | null) => Promise<void>;
  openNotes?: () => void;
  notes: ReadingNote[];
  saveNote: (quote: string, text: string) => void;
  owner: string;
  item: Entry;
  source: string;
  saved: boolean;
  disabled: boolean;
  focus: boolean;
  close: () => void;
  toggleFocus: () => void;
  save: () => void;
  mark: (read: boolean) => void;
  previous?: () => void;
  next?: () => void;
};

export function FeedReader({
  assist,
  download,
  changeDownload,
  notes,
  openNotes,
  saveNote,
  targets,
  send,
  addCard,
  owner,
  item,
  source,
  saved,
  disabled,
  focus,
  close,
  toggleFocus,
  save,
  mark,
  previous,
  next,
}: Props) {
  const [article, setArticle] = useState<TextArticle | null>(),
    [prefs, setPrefs] = useState(readerPreferences),
    [display, setDisplay] = useState(false),
    [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState('');
  function sendTo(action: Parameters<Props['send']>[0]) {
    try {
      setActionError('');
      send(action);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Unable to save.');
    }
  }
  const video = !!targets.videoId;
  const id = 'feed:' + item.url;
  const [fraction, setFraction] = useState(() => readProgress(owner, id));
  const scroll = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null);
  const position = useRef(fraction);
  useEffect(() => {
    if (item.letter) {
      setArticle(letterArticle(item.letter));
      return;
    }
    if (video && !download) {
      setArticle(null);
      return;
    }
    const request = new AbortController();
    setArticle(undefined);
    // A downloaded article opens without contacting its publisher.
    const task = download ? readDownload(owner, item.url) : requestText(item.url, request.signal);
    task
      .then((value) => {
        if (!request.signal.aborted) setArticle(value || null);
      })
      .catch(() => {
        if (!request.signal.aborted) setArticle(null);
      });
    return () => request.abort();
  }, [item.url, owner, retry]);
  const [working, setWorking] = useState(false),
    [confirm, setConfirm] = useState(false),
    [problem, setProblem] = useState('');
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  async function manage(action: 'save' | 'refresh' | 'remove') {
    if (working) return;
    setWorking(true);
    setProblem('');
    const task = new AbortController();
    job.current = task;
    try {
      const text =
        action === 'refresh' ? await requestText(item.url, task.signal) : action === 'save' ? article : null;
      task.signal.throwIfAborted();
      if (action !== 'remove' && !text) return;
      await changeDownload(text ?? null);
      if (action === 'refresh') setArticle(text);
      setConfirm(false);
    } catch (e) {
      if (!task.signal.aborted)
        setProblem(
          action === 'refresh'
            ? 'Update failed. Your previous copy is still available.'
            : e instanceof Error && e.message.startsWith('Offline storage')
              ? e.message
              : 'Could not change this download. Check device storage.',
        );
    } finally {
      setWorking(false);
    }
  }
  useLayoutEffect(() => {
    const el = scroll.current!;
    if (article === undefined) el.focus({ preventScroll: true });
    if (!article) return;
    const restore = () => {
      el.scrollTop = position.current * (el.scrollHeight - el.clientHeight);
    };
    restore();
    const resize = new ResizeObserver(restore);
    resize.observe(el);
    resize.observe(content.current!);
    const persist = () => writeProgress(owner, id, position.current);
    window.addEventListener('pagehide', persist);
    return () => {
      resize.disconnect();
      window.removeEventListener('pagehide', persist);
      persist();
    };
  }, [article, id, owner]);
  function adjust(change: Partial<typeof prefs>) {
    const next = { ...prefs, ...change };
    setPrefs(next);
    try {
      localStorage.setItem('remo-reader-display', JSON.stringify(next));
    } catch {}
  }
  const touch = useRef<{ x: number; y: number } | null>(null);
  return (
    <section className="feed-reader" aria-label="Article reader" data-theme-choice={prefs.theme}>
      <div className="fr-bar">
        <button aria-label="Back to articles" title="Back to articles" onClick={close}>
          <ArrowLeft size={18} />
        </button>
        <button
          aria-label="Previous article"
          title="Previous article (K)"
          disabled={!previous}
          onClick={previous}
        >
          <ChevronLeft size={17} />
        </button>
        <button aria-label="Next article" title="Next article (J)" disabled={!next} onClick={next}>
          <ChevronRight size={17} />
        </button>
        <span />
        <button
          aria-label={item.read ? 'Mark unread' : 'Mark read'}
          title="Toggle read (M)"
          onClick={() => mark(!item.read)}
        >
          {item.read ? <Check size={17} /> : <Circle size={13} />}
        </button>
        {!item.letter && (
          <>
            <button
              aria-label={saved ? 'Open in Bookmarks' : 'Save to Bookmarks'}
              title={saved ? 'Open in Bookmarks' : 'Save (S)'}
              disabled={!saved && disabled}
              onClick={save}
            >
              {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
            </button>
            <FeedNotes
              openNotes={openNotes}
              paper={content}
              loaded={article}
              notes={notes}
              disabled={disabled}
              saveNote={saveNote}
              addCard={addCard}
            />
          </>
        )}
        <button aria-label="Reading settings" aria-expanded={display} onClick={() => setDisplay(!display)}>
          <Type size={17} />
        </button>
        <button
          aria-label={focus ? 'Exit focus' : 'Focus reading'}
          title={focus ? 'Exit focus' : 'Focus reading'}
          onClick={toggleFocus}
        >
          {focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      {display && (
        <div className="fr-settings" role="group" aria-label="Reading settings">
          <div className="fr-seg" role="group" aria-label="Text size">
            <button
              disabled={prefs.size <= 14}
              onClick={() => adjust({ size: prefs.size - 1 })}
              aria-label="Smaller text"
              title="Smaller text"
            >
              A−
            </button>
            <span>{prefs.size}</span>
            <button
              disabled={prefs.size >= 28}
              onClick={() => adjust({ size: prefs.size + 1 })}
              aria-label="Larger text"
              title="Larger text"
            >
              A+
            </button>
          </div>
          <div className="fr-seg" role="group" aria-label="Typeface">
            {(['serif', 'sans'] as const).map((font) => (
              <button
                key={font}
                className={'fr-face-' + font}
                aria-label={font === 'serif' ? 'Serif' : 'Sans'}
                title={font === 'serif' ? 'Serif' : 'Sans'}
                aria-pressed={prefs.font === font}
                onClick={() => adjust({ font })}
              >
                Aa
              </button>
            ))}
          </div>
          <div className="fr-seg" role="group" aria-label="Paper">
            {['default', 'light', 'sepia', 'dark'].map((t) => {
              const label = t === 'default' ? 'Theme paper' : t[0].toUpperCase() + t.slice(1) + ' paper';
              return (
                <button
                  key={t}
                  aria-label={label}
                  title={label}
                  aria-pressed={prefs.theme === t}
                  onClick={() => adjust({ theme: t })}
                >
                  <i className="fr-swatch" data-paper={t} />
                </button>
              );
            })}
          </div>
          <div className="fr-seg" role="group" aria-label="Line width">
            {(['narrow', 'medium', 'wide'] as const).map((width, i) => (
              <button
                key={width}
                aria-label={width[0].toUpperCase() + width.slice(1) + ' lines'}
                title={width[0].toUpperCase() + width.slice(1) + ' lines'}
                aria-pressed={prefs.width === width}
                onClick={() => adjust({ width })}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                  {[5, 9, 13].map((y) => (
                    <line
                      key={y}
                      x1={6 - i * 2}
                      x2={12 + i * 2}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="fr-progress">{article && <i style={{ width: fraction * 100 + '%' }} />}</div>
      <div
        className="fr-scroll"
        ref={scroll}
        tabIndex={0}
        onScroll={(e) => {
          if (!article) return;
          const el = e.currentTarget,
            range = el.scrollHeight - el.clientHeight;
          if (range > 0) {
            position.current = Math.max(0, Math.min(1, el.scrollTop / range));
            setFraction(position.current);
          }
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = e.touches.length === 1 && t.clientX > 40 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => (touch.current = null)}
        onTouchEnd={(e) => {
          const t = touch.current;
          touch.current = null;
          if (!t || window.getSelection()?.toString()) return;
          const dx = e.changedTouches[0].clientX - t.x,
            dy = e.changedTouches[0].clientY - t.y;
          if (Math.abs(dx) > Math.max(70, Math.abs(dy) * 2)) (dx < 0 ? next : previous)?.();
        }}
      >
        <div
          ref={content}
          className="fr-paper"
          style={{
            fontSize: prefs.size,
            maxWidth: { narrow: 560, medium: 700, wide: 880 }[prefs.width],
            // Some themes and the sans headings option set --title-font to Inter, so name the faces directly.
            fontFamily:
              prefs.font === 'serif'
                ? '"Newsreader Variable", Newsreader, Georgia, "Times New Roman", serif'
                : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          }}
        >
          <small>
            {source}
            {item.date ? ' · ' + new Date(item.date).toLocaleDateString() : ''}
          </small>
          <h2>{item.title}</h2>
          <div className="fr-source">
            {item.letter ? (
              <span>Newsletter · On this device</span>
            ) : (
              <a target="_blank" rel="noopener noreferrer" href={item.url} onClick={() => mark(true)}>
                Original <ExternalLink size={13} />
              </a>
            )}
            {article && <span>{progressLabel(fraction, article.minutes)}</span>}
          </div>
          {!item.letter && (
            <div className="fr-tools" role="group" aria-label="Article tools">
              {article !== undefined && (article || item.summary) && (
                <FeedListen
                  paragraphs={article ? article.blocks.map((b) => b.text) : [item.summary]}
                  excerpt={!article}
                />
              )}
              {download ? (
                <button
                  aria-label="Offline copy"
                  title={'Saved offline ' + new Date(download.savedAt).toLocaleDateString()}
                  aria-expanded={offline}
                  className="is-on"
                  onClick={() => {
                    setOffline(!offline);
                    setConfirm(false);
                  }}
                >
                  <CheckCircle size={16} />
                  <span>Offline</span>
                </button>
              ) : (
                article && (
                  <button
                    aria-label="Save offline"
                    title="Save offline"
                    disabled={working}
                    onClick={() => manage('save')}
                  >
                    <Download size={16} />
                    <span>Save</span>
                  </button>
                )
              )}
              <button
                aria-label="AI reader"
                title="AI reader"
                onClick={() => {
                  const story = publicStory(item, article);
                  if (story) assist(story);
                }}
              >
                <Sparkles size={16} />
                <span>AI</span>
              </button>
              {video && (
                <button
                  aria-label="Watch and take notes"
                  title="Watch and take notes"
                  disabled={disabled}
                  onClick={() => sendTo('video')}
                >
                  <Play size={16} />
                  <span>Watch</span>
                </button>
              )}
              <button
                aria-label={targets.page ? 'Open page' : 'Create page'}
                disabled={disabled}
                title={
                  targets.page
                    ? 'Open your existing page'
                    : 'Create a page from your highlights and notes, or the excerpt'
                }
                onClick={() => sendTo('page')}
              >
                <FileText size={16} />
                <span>Page</span>
              </button>
              <button
                aria-label={targets.pinned ? 'Pinned' : 'Pin to board'}
                title={targets.pinned ? 'Pinned' : 'Pin to board'}
                className={targets.pinned ? 'is-on' : undefined}
                disabled={disabled || targets.pinned}
                onClick={() => sendTo('pin')}
              >
                {targets.pinned ? <CheckCircle size={16} /> : <Pin size={16} />}
                <span>{targets.pinned ? 'Pinned' : 'Pin'}</span>
              </button>
            </div>
          )}
          {!item.letter && ((download && offline) || working || problem) && (
            <div className="fr-download">
              {download && offline &&
                (confirm ? (
                  <>
                    <span>Remove offline copy? Your notes and bookmark stay.</span>
                    <button disabled={working} onClick={() => setConfirm(false)}>
                      Cancel
                    </button>
                    <button disabled={working} onClick={() => manage('remove')}>
                      Remove copy
                    </button>
                  </>
                ) : (
                  <>
                    <span>Saved offline {new Date(download.savedAt).toLocaleDateString()}</span>
                    <button
                      title="Update offline copy"
                      aria-label="Update offline copy"
                      disabled={working}
                      onClick={() => manage('refresh')}
                    >
                      <RefreshCw size={15} />
                    </button>
                    <button
                      title="Remove offline copy"
                      aria-label="Remove offline copy"
                      disabled={working}
                      onClick={() => setConfirm(true)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                ))}
              {working && <span role="status">Working…</span>}
              {problem && <span role="alert">{problem}</span>}
            </div>
          )}
          {actionError && <small role="alert">{actionError}</small>}
          {article ? (
            <>
              {article.blocks.map((b, i) =>
                b.heading ? (
                  <h3 data-passage key={i}>
                    {b.text}
                  </h3>
                ) : b.kind === 'code' ? (
                  <pre data-passage key={i}>
                    {b.text}
                  </pre>
                ) : b.kind === 'quote' ? (
                  <blockquote data-passage key={i}>
                    {b.text}
                  </blockquote>
                ) : (
                  <p data-passage key={i} className={b.kind === 'item' ? 'fr-item' : undefined}>
                    {b.text}
                  </p>
                ),
              )}
              {article.truncated && (
                <p className="fr-fallback" role="note">
                  This article is long, so only the beginning is shown. Open the original for the rest.
                </p>
              )}
            </>
          ) : (
            <>
              <p data-passage>{item.summary}</p>
              {!video && (
                <div className="fr-fallback" role="status">
                  {article === undefined
                    ? 'Opening article…'
                    : 'Full text unavailable. Open the original to continue.'}
                  {article === null && <button onClick={() => setRetry(retry + 1)}>Retry</button>}
                </div>
              )}
            </>
          )}
          {article && (
            <button
              className="fr-end"
              onClick={() => {
                mark(true);
                if (next) next();
                else close();
              }}
            >
              {next ? (item.read ? 'Next article' : 'Mark read and continue') : 'Finish reading'} <Check size={15} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
