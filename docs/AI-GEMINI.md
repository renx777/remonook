# Gemini with your own key

Status: web staging. No server change: requests go from the device straight to Google.

## Using it

1. Create a free key in [Google AI Studio](https://aistudio.google.com/apikey). Restrict it to the Gemini
   API: since May 2026 Google rejects unrestricted keys.
2. In **Settings → Connections → AI**, paste it. RemoNook checks it with a model listing. Choose where it
   is kept: This device, All my devices (synced, never in backups) or Until reload. These are the same
   places as lookup keys (`src/movie-keys.ts`).
3. In **Settings → AI apps → Which AI answers**, choose **Gemini (your own key)** and accept the notice.

Then, with Gemini chosen:
- **AI Assist** (answers, explanations, flashcards, MCQs, lists, outlines, mind maps, diagrams): same
  prompts and checks as RemoNook AI (`aiMessages`, `validateAiResult`). Web answers still use RemoNook's
  web search.
- **Photo to notes:** the photo is shrunk on the device and sent to Gemini as inline image data.
- **Spoken-answer grading:** dictation itself stays on RemoNook AI.
- **YouTube:** **Summarize with Gemini** on a video card. Gemini watches the public video and a
  "Summary (Gemini)" bullet with key points (with times) is added under the note. Free tier: up to
  8 hours of video a day. Public videos only.
- **Meeting notes** ([MEETING-NOTES.md](MEETING-NOTES.md)): recordings (up to 75 minutes, 14 MB) and uploads go
  to Gemini for the transcript, and the transcript for the summary. Guests can use it with their own key.
- **AI fill for Traits** ([AI-TRAIT-FILL.md](AI-TRAIT-FILL.md)): item titles, filled Traits and a little of each
  item's notes, 10 items per request.

Fallback: when Gemini is busy, its free allowance is used up, or a model is unavailable, RemoNook AI
answers instead (signed in) and says so. A refused key or a request Gemini declines is shown as an error.

## Privacy and terms

- The key and these requests go only to `generativelanguage.googleapis.com`, from the device (Google
  allows these browser requests). RemoNook's server never sees them.
- On Gemini's free tier, Google may use submitted content to improve its products, and people may review
  it. Paid (billed) projects are excluded.
- Google's Gemini API terms apply, including age (18+) and region rules. In the EEA, Switzerland and the
  UK only paid use is allowed.
- Google advises against putting keys in client code. Here the key belongs to the person using it, is
  stored like other personal keys, and is never shipped in the app.

## Code

- `src/gemini.mjs`: requests, errors, model fallback (`gemini-3.8-flash`, then `gemini-3.5-flash-lite`),
  AI Assist, grading, photo, YouTube, meeting transcripts and summaries, AI fill, and summary insertion.
- `src/ai-client.ts`: AI Assist routing and fallback.
- `src/PhotoNotes.tsx`, `src/VoiceReview.tsx`, `src/YoutubeDetails.tsx`, `src/MeetingNotes.tsx`, `src/TraitFill.tsx`.
- `src/ai-provider.ts` and `src/AiProviderChoice.tsx`: the choice.
- `src/MovieConnections.tsx` (`AiKeyConnections`): the key.
- Tests: `tests/gemini.test.mjs`.
