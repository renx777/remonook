# Agent coordination

[Phase 2 adoption and worker startup](ADOPTION.md) · [Assignment roster](assignments.json)

[Start or resume](START.md) · [Message protocol](PROTOCOL.md) · [Durable memory](../docs/project/PROJECT.md)

The shared desk holds explicitly recorded working messages. GitHub provides independent review and commit evidence. A new session can reconstruct the current state without the original chat.

The design draws on DesiLore's work in progress at commit 761625cd8ac8fa4d50b25dc50f9f73f008c061d6. RemoNook adds explicit two-party transfer, scope overlap checks, stale-head warnings, independent live staging comparison and a test-account lane. The protocol is repository-specific.

Use `node scripts/agents.mjs --help` for commands and `node --test tests/agent-harness.test.mjs` for offline simulation. Read operations never publish messages. A live connector or a human needs to update the private desk. The tool does not run a background agent.
