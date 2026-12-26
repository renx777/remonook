import { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { speechParts } from './feed-activity.mjs';

export function FeedListen({ paragraphs, excerpt }: { paragraphs: string[]; excerpt: boolean }) {
  const [parts, setParts] = useState<string[]>([]);
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !paragraphs.length) return null;
  return parts.length ? (
    <Player parts={parts} close={() => setParts([])} />
  ) : (
    <button
      aria-label={excerpt ? 'Listen to excerpt' : 'Listen'}
      title={excerpt ? 'Listen to excerpt' : 'Listen'}
      onClick={() => setParts(speechParts(paragraphs))}
    >
      <Headphones size={16} />
      <span>Listen</span>
    </button>
  );
}

function Player({ parts, close }: { parts: string[]; close: () => void }) {
  const synth = window.speechSynthesis;
  const offset = useRef(0);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState('');
  const [rate, setRate] = useState(1);
  const [index, setIndex] = useState(0);
  const [playing, play] = useState(false);
  const [error, report] = useState('');
  function cancel() {
    if (!current.current) return;
    current.current = null;
    synth.cancel();
  }
  useEffect(() => {
    const refresh = () => setVoices(synth.getVoices().filter((v) => v.localService));
    refresh();
    synth.addEventListener('voiceschanged', refresh);
    window.addEventListener('pagehide', stop);
    return () => {
      cancel();
      synth.removeEventListener('voiceschanged', refresh);
      window.removeEventListener('pagehide', stop);
    };
  }, []);
  function stop() {
    cancel();
    play(false);
  }
  function speak(i: number, speed = rate, name = voice) {
    cancel();
    report('');
    if (i >= parts.length) {
      offset.current = 0;
      play(false);
      setIndex(0);
      return;
    }
    const chosen = voices.find((v) => v.voiceURI === name) ?? voices[0];
    if (!chosen) {
      play(false);
      return;
    }
    setIndex(i);
    const start = offset.current;
    const u = new SpeechSynthesisUtterance(parts[i].slice(start));
    current.current = u;
    // Some mobile engines cancel on pause. Resume at the last reported word instead.
    u.onboundary = (e) => {
      if (
        current.current === u &&
        e.name === 'word' &&
        e.charIndex >= 0 &&
        start + e.charIndex < parts[i].length
      )
        offset.current = start + e.charIndex;
    };
    u.voice = chosen;
    u.lang = chosen.lang;
    u.rate = speed;
    u.onend = () => {
      if (current.current === u) {
        current.current = null;
        offset.current = 0;
        speak(i + 1, speed, name);
      }
    };
    u.onerror = () => {
      if (current.current === u) {
        current.current = null;
        play(false);
        report('Playback failed. Try another installed voice.');
      }
    };
    play(true);
    try {
      synth.speak(u);
    } catch {
      stop();
      report('Speech is unavailable.');
    }
  }
  function move(i: number) {
    offset.current = 0;
    if (playing) speak(i);
    else setIndex(i);
  }
  return (
    <div className="feed-listen" role="group" aria-label="Listen to article">
      <div className="fa-line">
        <strong>
          Listen · {index + 1} / {parts.length}
        </strong>
        <button aria-label="Close player" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {voices.length ? (
        <>
          <div className="fa-line">
            <button aria-label="Previous passage" disabled={!index} onClick={() => move(index - 1)}>
              <SkipBack size={16} />
            </button>
            <button
              aria-label={playing ? 'Pause reading' : 'Play passage'}
              onClick={() => (playing ? stop() : speak(index))}
            >
              {playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button
              aria-label="Next passage"
              disabled={index === parts.length - 1}
              onClick={() => move(index + 1)}
            >
              <SkipForward size={16} />
            </button>
            <select
              aria-label="Listening speed"
              value={rate}
              onChange={(e) => {
                const n = Number(e.target.value);
                setRate(n);
                if (playing) speak(index, n);
              }}
            >
              {[0.75, 1, 1.25, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <select
              aria-label="Device voice"
              value={voice || voices[0].voiceURI}
              onChange={(e) => {
                setVoice(e.target.value);
                if (playing) speak(index, rate, e.target.value);
              }}
            >
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} · {v.lang}
                </option>
              ))}
            </select>
          </div>
          <small>{parts[index]}</small>
        </>
      ) : (
        <small>No local voice available. Install a device voice to listen.</small>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
