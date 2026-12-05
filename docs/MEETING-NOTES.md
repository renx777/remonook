# Meeting notes

Record a meeting, upload a recording or paste a transcript. RemoNook writes the meeting notes, you review
and edit them, and they're added as one branch, which a single Undo removes.

## Where to start
- **Bullet menu → Meeting notes…** or type **`/meeting`** in a bullet: the notes go under that bullet.
- **Command palette → Record a meeting:** the notes go into the **Inbox**.

You need to be signed in, or to use your own Gemini key (Settings → AI apps).

## Sources
| Source | With your own Gemini key | With RemoNook AI |
|---|---|---|
| **Record** | One recording at 24 kbps, up to 75 minutes. Sent to Gemini when you stop. | One-minute parts sent to Whisper as you go; the transcript grows live. Stops when your daily minutes run out. |
| **Upload a recording** (M4A, MP3, WAV, WebM, Ogg) | Up to 14 MB in one request. | Decoded on the device and sent as one-minute 16 kHz WAV parts. |
| **Paste a transcript** (Zoom, Teams, Meet…) | Summarised by Gemini. | Summarised by RemoNook AI. |

- **Fallback:** when Gemini is busy, out of free allowance or the model is unavailable, RemoNook AI takes
  over and says so. This needs you to be signed in.
- **While recording:** the screen is kept awake (Wake Lock). Phones may still stop recording when the
  screen locks or the app goes to the background.
- **Draft:** until you save or discard, the transcript so far (and, on the Gemini route, the audio parts)
  is kept in this device's IndexedDB. Next time, the dialog offers **Resume**.
- **Audio:** never stored in your notes or on RemoNook's server. Only the transcript is kept, if you
  choose to keep it.

## Review, then save
1. **Transcript:** you can correct it and give the meeting a title, then choose **Summarise**.
2. **Review:** edit the title, summary and decisions, and add, remove or edit the next actions (each with
   an owner and a due date). Choose whether to keep the transcript.
3. **Add meeting notes** adds:
   - **`Title · date`**
     - **Traits:** Date, Duration and Participants (when names were said).
     - **Summary**, **Decisions**
     - **Next actions:** to-do tasks, as "text — owner (due date)". A due date also sets the task's date.
     - **Discussion:** each topic with its points.
     - **Transcript:** collapsed, in paragraphs with `[mm:ss]` times.

The summary uses only what was said; the prompt treats the transcript as data, never as instructions.

## Allowances (RemoNook AI)
- **Transcription:** 30 minutes per account per UTC day, shared with Dictation (it was 10). `/ai/status`
  reports `audioRemainingSeconds` and `audioDailySeconds`.
- **Summaries:** 1,500 neurons per account per day, settled to actual use. An hour-long meeting costs
  about 250. Transcripts are capped at 60,000 characters. `/ai/status` reports `meetingAvailable`.
- **Limits:** everything also counts toward the shared 8,000-neuron daily app limit. No D1 change.

## Code
- **`src/meeting-notes.mjs`** is shared by the Worker, Gemini and the app:
  - `meetingPrompt` and `validateMeetingResult`, for the prompt and its checks;
  - `splitTranscript` and `insertMeeting`, which build the branch;
  - the WAV helpers `toMono16k` and `wavChunks`.
- **`src/meeting-audio.ts`:** the recorder (chunks or continuous, pause and resume), transcription calls,
  decoding uploads, and the IndexedDB draft.
- **`src/MeetingNotes.tsx`:** the dialog. It is wired up in `src/main.tsx` (`action:meeting`), the slash
  menu (`src/SlashMenu.tsx`) and the command palette.
- **`cloud/ai.mjs`:** `POST /ai/meeting` (`summarizeMeeting` through `jsonReply`) and the higher
  `AUDIO_DAILY_SECONDS`.
- **`src/gemini.mjs`:** `geminiTranscribe` and `geminiMeeting`.
- **Tests:** `tests/meeting-notes.test.mjs`, plus the browser check `scripts/e2e-meeting-traits.mjs`
  (Gemini mocked).
