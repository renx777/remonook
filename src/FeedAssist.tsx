import { useBackClose } from './back-stack';
import { useEffect, useRef, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import type { User } from 'firebase/auth';
import { aiRequest } from './ai-client';
import { geminiKeyInUse, providerNote } from './ai-provider';
import { validateAiResult } from './ai-contract.mjs';
import { readingRequests } from './feed-ai.mjs';

export type Story = { title: string; text: string; full: boolean };
type Props = { stories: Story[]; reader: boolean; user: User | null; close: () => void };

export function FeedAssist({ stories, reader, user, close }: Props) {
  useBackClose(true, close);
  const modal = useRef<HTMLDialogElement>(null);
  const active = useRef<AbortController | null>(null);
  const [mode, change] = useState(reader ? 'Summarize' : 'Briefing');
  const [picked, pick] = useState(stories.slice(0, reader ? 1 : 5));
  const [language, setLanguage] = useState('English');
  const [focus, setFocus] = useState('');
  const [part, section] = useState(0);
  const [busy, wait] = useState(false);
  const [result, answer] = useState('');
  const [credit, setCredit] = useState('');
  const [error, report] = useState('');
  const many = mode === 'Briefing' || mode === 'Compare';
  const gemini = !!geminiKeyInUse();
  const input = mode === 'Translate' ? language.trim() : mode === 'Briefing' ? focus.trim() : '';
  const requests: { question: string; context: string }[] = readingRequests(mode, picked, input);
  const request = requests[part];
  function reset() {
    section(0);
    answer('');
    report('');
    setCredit('');
  }
  function stop() {
    active.current?.abort();
    active.current = null;
    wait(false);
  }
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => {
      active.current?.abort();
      dialog.close();
    };
  }, []);
  async function run() {
    if (!request || active.current) return;
    const task = new AbortController();
    active.current = task;
    wait(true);
    report('');
    answer('');
    setCredit('');
    try {
      let done: { result: unknown } | undefined;
      await aiRequest(
        user,
        'generate',
        { ...request, requestId: crypto.randomUUID() },
        task.signal,
        (event) => {
          if (event.type === 'done') done = event;
        },
      );
      if (task.signal.aborted) return;
      const event = done;
      const output = validateAiResult('answer', event?.result, []);
      if (!('text' in output) || !output.supported)
        throw Error('Insufficient evidence. Try another excerpt.');
      answer(output.text);
      setCredit(providerNote(event) || 'Answered by RemoNook AI.');
    } catch (e) {
      if (!task.signal.aborted) report(e instanceof Error ? e.message : 'AI is unavailable. Try again.');
    } finally {
      if (active.current === task) stop();
    }
  }
  return (
    <dialog ref={modal} className="feed-assist" aria-label="AI reader" onCancel={close}>
      <div className="fa-line">
        <strong>
          <Sparkles size={16} /> AI reader
        </strong>
        <button aria-label="Close AI reader" onClick={close}>
          <X size={17} />
        </button>
      </div>
      <fieldset disabled={busy}>
        <div className="fa-line">
          {['Summarize', 'Translate', 'Compare', 'Briefing'].map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                if (mode === m) return;
                change(m);
                reset();
                pick(
                  m === 'Briefing'
                    ? stories.slice(0, 5)
                    : m === 'Compare'
                      ? stories.slice(0, 2)
                      : [picked[0] || stories[0]],
                );
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {many && (
          <>
            <small>
              Choose {mode === 'Compare' ? '2' : '1'}–5 stories from the first {stories.length} in this view.
            </small>
            <div className="fa-list">
              {stories.map((s, i) => (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={picked.includes(s)}
                    disabled={!picked.includes(s) && picked.length >= 5}
                    onChange={() => {
                      reset();
                      pick(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s]);
                    }}
                  />
                  {s.title}
                </label>
              ))}
            </div>
          </>
        )}
        {mode === 'Briefing' && (
          <label>
            What matters to you?
            <input
              placeholder="Optional topics or interests"
              value={focus}
              maxLength={200}
              onChange={(e) => {
                reset();
                setFocus(e.target.value);
              }}
            />
          </label>
        )}
        {mode === 'Translate' && (
          <label>
            Translate into
            <input
              value={language}
              maxLength={60}
              onChange={(e) => {
                reset();
                setLanguage(e.target.value);
              }}
            />
          </label>
        )}
        {requests.length > 1 && (
          <label>
            Long article · one section per request
            <select
              value={part}
              onChange={(e) => {
                reset();
                section(Number(e.target.value));
              }}
            >
              {requests.map((_, i) => (
                <option key={i} value={i}>
                  Section {i + 1} of {requests.length}
                </option>
              ))}
            </select>
          </label>
        )}
        {request && (
          <details>
            <summary>
              Preview {many ? 'source excerpts' : picked[0].full ? 'article text' : 'feed excerpt'}
            </summary>
            <div className="fa-text">{request.context}</div>
          </details>
        )}
      </fieldset>
      <small>
        {gemini ? 'Gemini via Google' + (user ? ' with RemoNook AI fallback' : '') : 'RemoNook AI'} receives
        the preview and any preferences when you generate. Verify answers against the originals.
      </small>
      {!user && !gemini ? (
        <p>Sign in or connect and select Gemini in Settings to generate.</p>
      ) : busy ? (
        <button onClick={stop}>Cancel request</button>
      ) : (
        <button
          className="feeds-primary"
          disabled={!request || (mode === 'Translate' && !input)}
          onClick={run}
        >
          Generate
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {busy
          ? 'Reading…'
          : result && (
              <>
                <div className="fa-text" dir="auto">
                  {result}
                </div>
                <small>{credit}</small>
              </>
            )}
      </div>
    </dialog>
  );
}
