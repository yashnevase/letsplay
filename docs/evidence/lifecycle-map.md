# Lifecycle map — every stage → concrete artifacts

Stage names: confirm against the submission form; the GfG page names the range "Understand … Automate". Fill each cell with links (file paths, commit hashes, CI run URLs). Empty cells are listed under Gaps, not invented.

| Stage | What we did | Artifacts (links) | Codex mechanism used | Model/effort |
|---|---|---|---|---|
| Understand | interviews, competitor check, scope | docs/discovery/* | product-discovery skill | |
| Plan | PRD, ADRs, task issues | docs/01-PRD.md, docs/adr/* | architect agent | |
| Design | schema, API, wireframes, tokens | docs/03, 04, 07 | architect, ui-design-system | |
| Build | modules, scheduler, payments, UI | commits (git log) | lead, scheduler agent, skills | |
| Test | unit, integration, race, e2e, load | tests/, docs/08, load-test output | qa agent, Playwright MCP | |
| Review | security + architecture review, fixes | docs/evidence/review-findings.md | security agent (read-only) | |
| Release | tag, deploy, smoke test | docs/evidence/release.md | release-engineering skill | |
| Automate | CI, deploy-on-tag, nightly checks, evidence check | .github/workflows/* | GitHub Actions | |

## Gaps
(list anything not yet evidenced)
