# Security and permissions assessment

Scope: Slices 1–5. Slice 1 has no network, credentials or synced writes. Everything about live access here is a proposal pending F7 and F8.

## Trust boundaries

1. **Repository text** (titles, bodies, comments, file contents, branch names) is untrusted input from anyone who can comment. It is never executed, evaluated, used as a URL without checks, or treated as instructions. That includes text passed to MCP or AI later.
2. **Declared aliases** (`from`, `to`) are labels. Authority comes only from the owner, per AGENTS.md and `harness/PROTOCOL.md` "Boundaries". The UI never shows an alias as a verified identity, and nothing is inferred as approval.
3. **GitHub credentials** exist only in the Worker. The browser, notes, synced document, logs, backups and MCP never see them.
4. **The RN2 desk** is private account data. It is read only in its own account and never sent to GitHub, another account or the Worker.

## Threats and mitigations

| Threat | Mitigation | Slice | Test |
| --- | --- | --- | --- |
| Prompt or instruction injection in comments | Plain-text rendering. No automation acts on content. Context pack wraps source text in a fenced "untrusted source text" block | 1 | Fixture with hostile instructions renders inert |
| HTML or script injection | Render as text. Any Markdown goes through the existing DOMPurify allow-list (`src/Bookmarks.tsx` precedent). No `dangerouslySetInnerHTML` from facts | 1 | `<img onerror>`, `javascript:` and SVG payloads in fixtures |
| Malicious links and SSRF | Source links are built from IDs (`https://github.com/<repo>/issues/<n>#issuecomment-<id>`), never copied from bodies. Other URLs show as text. The Worker never fetches URLs found in content | 1–2 | Link builder unit tests |
| Oversized or deeply nested payloads | Per-field caps (plain comments: summary 500 characters plus a pointer; raw envelope comments: full body up to the protocol's 6,000-character cap, 2,000 and 4 MiB per project), 6,000-character envelope (`protocol.mjs`), 1 MiB response cap (google-tasks precedent), 5,000 events per project | 1–2 | Oversize fixtures |
| Alias impersonation and edited events | `author_association` check, edited-event flag and wrong-thread rejection, all from `assess`. Edited events never create claims. "Declared as" labelling | 1 | Spoofed `from`, edited comment and non-member fixtures |
| Cross-account leakage | Fact store keyed by `accountLocalKey` and `storageAccountKey()`. Project keyed by account plus immutable repo ID. Device-only workspaces stay isolated | 1–2 | Two-account test: same issue number, different repos |
| Token leakage | GitHub App private key, client secret and installation tokens in Worker secrets only. Tokens minted per request with `repository_ids` and read-only `permissions`, never persisted client-side. `guardPublication` regex already matches `ghs_` | 2 | Response-body scan in tests. No `Authorization` in client logs |
| Over-broad permissions | GitHub App, not OAuth App or personal tokens. Selected repositories only. Permissions listed below | 2 | Permission manifest review |
| Installation hijack (binding someone else's installation) | Bind installation to the RemoNook account only through the App's user-authorization callback. This uses a short-lived GitHub **user-to-server token** (it needs the App's client secret) to confirm the GitHub user can access the installation. The user token is used once and then discarded, never stored. One-use state and nonce, `__Host-` cookie and `postMessage` origin check (all as in `cloud/google-tasks.mjs`) | 2 | Replay and wrong-state tests |
| Revocation | Check installation and repository access on every fetch. A `401`/`404` marks the connection `reconnect` and clears that project's facts. Later, the `installation`/`installation_repositories` webhooks do the same | 2, 5 | Revoked-installation mock |
| Webhook spoofing | `X-Hub-Signature-256` HMAC over the raw body, constant-time compare, delivery-ID dedupe, size limit, async processing and periodic reconciliation | 5 | Spoofed, replayed and oversized deliveries |
| Rate-limit exhaustion | Per-account and per-repository budgets, conditional requests, `Retry-After` and `x-ratelimit-reset` with jitter, manual refresh only until Slice 5 | 2 | 429 and secondary-limit mocks |
| Telemetry leakage | No bodies, titles or aliases in logs or diagnostics. Counts and error codes only | 1+ | Log snapshot test |
| Private text cached on devices | Explicit consent at connect (F8). Facts window 30 days (F6). Cleared on disconnect or revoke. Backups exclude facts | 2 | Backup excludes facts store |
| Public repository disclosure | This repository is public: only synthetic fixtures, no private pilot names, IDs or links | 0+ | Fixture review. `guardPublication` over fixtures in tests |

## Proposed GitHub App permissions (read-only; confirm before Slice 2)

| Permission | Level | Needed for |
| --- | --- | --- |
| Metadata | Read (mandatory) | Repository ID, name, default branch |
| Issues | Read | Issues, issue comments, milestones, labels |
| Pull requests | Read | PRs, reviews, review comments, head SHAs |
| Checks | Read | Check runs on PR heads |
| Contents | Read | Bounded detection files at a pinned ref only (`DETECT_PATHS`) |
| Actions | Not requested at first | Add only if check runs prove insufficient |
| Commit statuses | Read, optional | Repositories that use statuses instead of checks |

No write permission of any kind. No organization permissions. No user email.

**Platform facts checked on 2026-12-14 in GitHub Docs:**

- Installation tokens expire after one hour.
- A token can be narrowed with `repositories` or `repository_ids` and a `permissions` object, but never beyond what the App was granted.
- Installation rate limits scale with the account's users and repositories.
- Since April 2026, GitHub has been rolling out a new installation-token format that isn't 40 characters long, so code must never validate token length. See [Generating an installation access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) and [Authenticating as an installation](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation).

Re-check both pages before Slice 2.

## Credentials and environments

- **Separate GitHub Apps** for staging and production. Separate keys on one App are not enough, because installations belong to the App, so two keys would share every installation. Each App has its own private key, client ID and secret, and webhook secret. Staging never reads production installation rows. This follows the `resolveEnvironment` separation in `src/environment.mjs` and `docs/ENVIRONMENTS.md`.
- Secrets live only in Worker secrets or the owner's environment secret store (AGENTS.md "Credentials"). Nothing goes in `wrangler.*.jsonc`, docs or fixtures.
- New D1 tables (`github_connections`, `github_oauth`, later `github_deliveries`) are additive, mirror `cloud/google-tasks.sql`, and need explicit approval for staging and again for production.

## Pre-live checklist (gate for Slice 2)

- [ ] F7 and F8 decided in writing by the owner.
- [ ] GitHub Docs pages above re-read. Permission manifest matches this table.
- [ ] Cross-account, revoked, renamed and transferred repository tests pass against the mock transport.
- [ ] On the pilot repository, check what `author_association` an installation token reports for org members whose membership is private. If it is `CONTRIBUTOR` or `NONE`, decide how the REMONOOK/1 trust rule applies before going live (R14).
- [ ] Facts cleared on disconnect, verified with IndexedDB inspection.
- [ ] No GitHub credential reachable from the client bundle (`npm run build:staging` artifact grep).
- [ ] Logs redacted (snapshot test).
- [ ] Independent security review by a different tool or person.
