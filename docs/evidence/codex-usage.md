# How Codex was used (one traceable example each)

| Mechanism | Where it lives | Example (link a commit / log entry) | Why it mattered |
|---|---|---|---|
| AGENTS.md constitution | /AGENTS.md | | stopped check-then-insert booking; enforced pure scheduler |
| Project skills | /.agents/skills/* | | |
| Custom subagents (scoped ownership) | /.codex/agents/*.toml | | |
| Command rules | /.codex/rules/default.rules | | |
| MCP (Playwright) | | | browser evidence for e2e |
| Community skills installed | RESOURCES.md list | | |
| GitHub Actions | /.github/workflows/ci.yml | | automation independent of API billing |
| Plan-before-code on multi-file tasks | PR descriptions | | |

## Where we deliberately did NOT use agents in parallel
(e.g. concurrent edits to the same module — controlled ownership instead; explain.)
