# 2026-12-14-desk-markdown-escapes

## Scope
Agent harness tooling only (`harness/desk.mjs`, `harness/ADOPTION.md`, `tests/agent-desk.test.mjs`). Branch `claude/project-thread-md7y8d`, based on main at d7d86c9. Found while building Connected Projects Slice 1 (PR 226), whose in-app reader reads notes directly and is not affected. No app, sync, server or MCP connector code changes.

## Cases
- Reading: the RemoNook connector returns bullet text as Markdown, and `escapeText` in `src/ai-markdown.mjs` backslash-escapes literal `*`, `` ` ``, `\`, word-boundary `_`, `=` runs and similar. An RN2 event whose JSON text used these, or any JSON `\"` escape, arrived as invalid JSON, so `node scripts/agents.mjs desk` flagged it as `Invalid event JSON` and ignored it.
- Writing: `desk-draft` printed the raw JSON line. When an agent appended it with write_notes, the Markdown parser turned `*x*` into italic, `` `x` `` into code and `\\` into `\`, so the stored event lost characters or became invalid JSON.
- Expected: any summary text, including Markdown characters, backslashes and quotes, survives draft, write_notes, read_page and desk unchanged.

## Decision
The connector's escaping is deliberate: it lets read-modify-write keep literal text and formatting apart, and other MCP clients depend on it. The fix belongs in the harness, which is a Markdown consumer and producer.
- `desk()` removes backslash escapes for the same character set that `src/ai-markdown.mjs` recognises before `JSON.parse`. Every backslash in connector output is itself escaped, so the inverse is exact.
- `deskDraft()` escapes those characters in the printed line, so write_notes stores the literal event. The secret guard still runs on the unescaped line.
- Events stored earlier are compatible: a correctly stored event reads back escaped and now parses. An event whose characters were already turned into formatting cannot be recovered and still warns.
- Rollback: revert the commit. No data or schema migration.

## Verification
- `node --test tests/agent-desk.test.mjs`: 12 of 12 pass. Three new regression tests use the real `parseMarkdown` and `inlineMarkdown` to model write_notes and read_page, and check escape reversibility. With the old `desk.mjs` the three new tests fail.
- Full `npm test` and `node scripts/check-project-log.mjs origin/main` results are in the PR.
- Not tested against the live test-account Agent desk from this cloud session.

## Follow-up
- write_notes also converts known `:shortcode:` emoji names in text. Avoid writing those inside desk summaries; not changed here.
- After merge, a desk user can re-read an existing thread with `desk` to confirm earlier warnings clear.

## Dashboard
Pending. The Agent desk is not readable from this cloud session. Next action: mirror this record in the Change log when the test account is available.
