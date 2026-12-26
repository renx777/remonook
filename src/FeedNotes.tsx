import { useEffect, useRef, useState, type RefObject } from 'react';
import { Layers, Highlighter, NotebookPen, X } from 'lucide-react';
import { uniqueOffset } from './feed-notes.mjs';
export type ReadingNote = { id: string; text: string; quote: boolean; parentId: string | null };
type Props = {
  addCard: (question: string, answer: string) => void;
  openNotes?: () => void;
  paper: RefObject<HTMLDivElement | null>;
  notes: ReadingNote[];
  disabled: boolean;
  loaded: import('./feed-store').TextArticle | null | undefined;
  saveNote: (quote: string, note: string) => void;
};

function passages(root: HTMLElement) {
  const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-passage]'));
  const starts: number[] = [];
  let text = '';
  for (const el of blocks) {
    starts.push(text.length);
    text += el.textContent + '\n';
  }
  function location(offset: number) {
    let i = starts.length - 1;
    while (i >= 0 && starts[i] > offset) i--;
    const node = blocks[i]?.firstChild;
    return node && node.nodeType === Node.TEXT_NODE ? { node, at: offset - starts[i] } : null;
  }
  return {
    blocks,
    rangeFor(quote: string) {
      const start = uniqueOffset(text, quote);
      if (start < 0) return;
      const a = location(start),
        b = location(start + quote.length);
      if (!a || !b) return;
      const r = document.createRange();
      r.setStart(a.node, a.at);
      r.setEnd(b.node, b.at);
      return r;
    },
  };
}

export function FeedNotes({ addCard, openNotes, paper, notes, disabled, loaded, saveNote }: Props) {
  const [selection, setSelection] = useState(''),
    [status, setStatus] = useState('');
  const [quote, setQuote] = useState(''),
    [draft, setDraft] = useState(''),
    [error, setError] = useState('');
  const card = useRef<HTMLDialogElement>(null);
  const [question, setQuestion] = useState(''),
    [answer, setAnswer] = useState(''),
    [cardError, setCardError] = useState('');
  function study(text: string) {
    setQuestion('');
    setAnswer(text);
    setCardError('');
    card.current?.showModal();
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [anchors, setAnchors] = useState(new Map<string, Range>());
  useEffect(() => {
    const root = paper.current!;
    const { blocks, rangeFor } = passages(root);
    const found = new Map<string, Range>();
    for (const n of notes)
      if (n.quote) {
        const r = rangeFor(n.text);
        if (r) found.set(n.id, r);
      }
    setAnchors(found);
    const registry = (globalThis.CSS as any)?.highlights,
      Highlight = (globalThis as any).Highlight;
    if (registry && Highlight) registry.set('feed-passages', new Highlight(...found.values()));
    function change() {
      if (dialog.current?.open || card.current?.open) return;
      const s = window.getSelection();
      const range = s?.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
      if (!range || !root.contains(range.commonAncestorContainer)) {
        setSelection('');
        return;
      }
      if (
        range.commonAncestorContainer.nodeType === Node.TEXT_NODE &&
        range.commonAncestorContainer.parentElement?.hasAttribute('data-passage')
      ) {
        setSelection(range.toString().trim());
        return;
      }
      const parts = [];
      for (const el of blocks) {
        if (!range.intersectsNode(el)) continue;
        const part = document.createRange();
        part.selectNodeContents(el);
        if (el.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
        if (el.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
        parts.push(part.toString());
      }
      setSelection(parts.join('\n').trim());
    }
    document.addEventListener('selectionchange', change);
    return () => {
      registry?.delete('feed-passages');
      document.removeEventListener('selectionchange', change);
    };
  }, [notes, loaded, paper]);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 2600);
    return () => clearTimeout(timer);
  }, [status]);
  function open() {
    if (!draft.trim()) setQuote(selection);
    setError('');
    dialog.current?.showModal();
  }
  function submit(q: string, text: string) {
    if (disabled) return;
    try {
      saveNote(q, text);
      if (text) setDraft('');
      setSelection('');
      window.getSelection()?.removeAllRanges();
      dialog.current?.close();
      setStatus('Saved to Notes');
    } catch (e) {
      if (!dialog.current?.open) open();
      setError(e instanceof Error ? e.message : 'Unable to save.');
    }
  }
  return (
    <>
      <button
        title="Article notes"
        aria-label="Article notes"
        className="fr-notes-button"
        onPointerDown={(e) => e.preventDefault()}
        onClick={open}
      >
        <NotebookPen size={17} />
        {notes.length > 0 && <i />}
      </button>
      {selection && !disabled ? (
        <div className="fr-capture" onPointerDown={(e) => e.preventDefault()}>
          {selection.length > 8000 ? (
            'Select a shorter passage'
          ) : (
            <>
              <button onClick={() => submit(selection, '')}>
                <Highlighter size={15} />
                Highlight
              </button>
              <button onClick={open}>
                <NotebookPen size={15} />
                Add note
              </button>
              {selection.length <= 4000 && (
                <button
                  title="Create flashcard"
                  aria-label="Create flashcard"
                  onClick={() => study(selection)}
                >
                  <Layers size={15} /> Card
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        status && (
          <div role="status" className="fr-capture">
            {status}
          </div>
        )
      )}
      <dialog ref={card} className="feed-organize fr-notes" aria-label="New flashcard">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              addCard(question, answer);
              card.current?.close();
              setSelection('');
              window.getSelection()?.removeAllRanges();
              setStatus('Saved to Study Desk');
            } catch (err) {
              setCardError(err instanceof Error ? err.message : 'Unable to save.');
            }
          }}
        >
          <header>
            <strong>New flashcard</strong>
            <button type="button" aria-label="Cancel flashcard" onClick={() => card.current?.close()}>
              <X size={16} />
            </button>
          </header>
          <label>
            Question
            <input
              autoFocus
              required
              maxLength={600}
              placeholder="What do you want to remember?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <label>
            Answer
            <textarea
              required
              rows={5}
              maxLength={4000}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
          </label>
          {cardError && <p role="alert">{cardError}</p>}
          <footer>
            <button disabled={disabled || !question.trim() || !answer.trim() || answer.length > 4000}>
              Add to Study Desk
            </button>
          </footer>
        </form>
      </dialog>
      <dialog
        ref={dialog}
        aria-label="Article notes"
        className="feed-organize fr-notes"
        onClose={() => setSelection('')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(quote, draft);
          }}
        >
          <header>
            <strong>Article notes</strong>
            <button type="button" aria-label="Close notes" onClick={() => dialog.current?.close()}>
              <X size={16} />
            </button>
          </header>
          {!disabled && (
            <>
              {quote && <blockquote>{quote}</blockquote>}
              <label>
                Your note
                <textarea
                  maxLength={4000}
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={quote ? 'Add a thought about this passage…' : 'What stood out?'}
                />
              </label>
              <small>Saved as bullets in Notes with a link to the bookmark.</small>
              {error && <p role="alert">{error}</p>}
              <footer>
                <button type="submit" disabled={(!draft.trim() && !quote) || quote.length > 8000}>
                  Save to Notes
                </button>
              </footer>
            </>
          )}
          {openNotes && (
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                openNotes();
              }}
              disabled={!!draft.trim()}
            >
              Open in Notes
            </button>
          )}
          {notes.length === 0 ? (
            <small>Select text in the article to highlight a passage.</small>
          ) : (
            <div className="fr-clips">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className={
                    n.quote ? 'fr-quote' : n.parentId?.startsWith('feed-quote-') ? 'fr-thought' : ''
                  }
                >
                  {n.text}
                  {!disabled && n.text.length <= 4000 && (
                    <button type="button" onClick={() => study(n.text)}>
                      <Layers size={14} /> Make flashcard
                    </button>
                  )}
                  {n.quote &&
                    (anchors.has(n.id) ? (
                      <button
                        type="button"
                        onClick={() => {
                          dialog.current?.close();
                          anchors
                            .get(n.id)
                            ?.startContainer.parentElement?.scrollIntoView({ block: 'center' });
                        }}
                      >
                        Show passage
                      </button>
                    ) : (
                      <small>Exact location unavailable</small>
                    ))}
                </div>
              ))}
            </div>
          )}
        </form>
      </dialog>
    </>
  );
}
