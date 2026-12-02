# Kado: an opt-in AI provider for structured requests

Status: web staging. The key is the Worker secret `KADO_API_KEY` on `remo-sync-staging`, added by the
owner in Cloudflare. It is never in code or config.

## What Kado is

- **The service:** [kado.so](https://kado.so) is an OpenAI-compatible gateway (`https://api.kado.so/v1`)
  with free inference paid for by ads. Builders earn a share of ad revenue (the "Earned" figure in the
  Kado dashboard).
- **Model:** `kado` is DeepSeek-V4.1-Flash, run on Microsoft Azure.
- **Limits:** a soft daily cap of 200 requests or 400k tokens per person, after which Kado switches to
  `kado-overflow`, and a hard cap of 1,000 requests or 2M tokens.
- **What the API offers:** chat completions, responses and model listing. There are no embeddings,
  images, audio or vision.
- **Request rules:** every request carries an opaque per-person `safety_identifier`. Built-in web search
  is on unless the request sends `x-kado-web-search: off`.
- **Data:** Kado says it never trains on conversations and never sells data. It publishes no retention
  period ([privacy](https://kado.so/legal/privacy),
  [retention](https://kado.so/docs/data-retention-and-privacy)).
- **Ads:** Kado adds sponsored offer blocks (`<kado_verified_offer>`, …) to the model's context, and the
  model may mention them. It skips this for strict JSON requests, tool calls, general Q&A and coding
  ([how ads work](https://kado.so/docs/advertising/how-it-works)). There is no documented off switch.

## How RemoNook uses it

- **Opt-in, per account, per device.** Settings → AI apps → *AI for flashcards, lists and grading*:
  RemoNook AI (default) or Kado (free, ad-supported). Choosing Kado first shows what is sent and where.
- **Structured requests only:** AI Assist flashcards, MCQs, lists, outlines, mind maps and diagrams, plus
  voice-review grading. Free-text answers, web research, explanations, photos, images, dictation and
  search by meaning always use RemoNook AI (Workers AI).
- **Ad guard:** every Kado answer is parsed and checked before anything is shown (`sponsoredContent` in
  `src/ai-contract.mjs`). It rejects Kado offer tags and sponsor, cashback, promo-code and affiliate
  wording. A rejected answer is never shown; RemoNook AI answers instead.
- **Fallback:** when Kado is busy, rate-limited or refused, gives an invalid or sponsored answer, or the
  account has used its 150 Kado requests for the day, the same request runs on RemoNook AI. The app says
  so ("Kado was busy; answered by RemoNook AI.").
- **Identity:** Kado receives an HMAC of the account id (`rn_…`), never the account id or an email.
- **Records:** one `ai_requests` row per Kado call (`kado:<request id>`, reserved 1), for the daily
  count. As with other AI rows, no prompt or answer is stored. RemoNook sends no web-search requests to
  Kado.

Code: `cloud/kado.mjs` (client and ad guard use), `cloud/ai.mjs` (`tryKado`, routing for generate and
grade), `src/ai-provider.ts` (the choice), `src/AiProviderChoice.tsx`. Tests: `tests/ai-kado.test.mjs`.

## Open points

- Kado is new: its terms are dated 1 December 2026. Its limits, ads and models may change.
- No published retention period for Managed Free prompts.
- Earnings: RemoNook's requests are the kind Kado keeps ad-free, so expect "Earned" to stay near $0.
- Production needs separate owner approval.
