---
name: evidence-pack
description: Use throughout the build to log work and at the end to assemble the Codex Evidence Pack and submission README. Evidence must be traceable, never invented.
---

# Evidence pack

The judges score the *process* (lifecycle, Codex use, model/effort discipline = 75 of 100 points). Evidence is a receipt chain, not a narrative.

## Files (docs/evidence/)
- `build-log.md` — append-only; one entry per substantial task (use `npm run evidence:log`).
- `model-routing.md` — table `Task | Model | Effort | Why | Skill/Agent | Commit/PR | Tests | Outcome`. Record the model and effort actually selected in your Codex client at that moment.
- `lifecycle-map.md` — the 8 stages (Understand, Plan, Design, Build, Test, Review, Release, Automate — confirm names against the workshop/submission form) each linked to concrete artifacts: files, commits, CI runs, screenshots.
- `codex-usage.md` — where AGENTS.md, skills, subagents, rules, MCP, GitHub Actions were used, with one example each (link to commit/trace).
- `review-findings.md` — security/QA agent findings and what was fixed (before/after commit).
- `release.md` — tag, deployed URL, CI run URL, load-test numbers, test counts.
- `screens/` — timestamped screenshots; `traces/` — Playwright traces / exported agent sessions if available.

## Rules
- No hidden chain-of-thought. Record decisions, commands, test output, outcomes.
- Every row links to something verifiable (commit hash, file path, CI URL).
- Gaps are listed honestly under `## Gaps` rather than filled with plausible text.
- Commit trailer `Assisted-by: Codex (<model>, <effort>)` makes `git log` itself evidence.

## Final assembly
1. Rebuild `model-routing.md` and `lifecycle-map.md` from the log + `git log`.
2. Run the whole suite; paste counts into `release.md`.
3. README for a judge with four minutes: problem (1 sentence), live link (no sign-up needed), 60-sec demo GIF/video, architecture diagram, evidence index, honest limitations.
4. Cross-check against the submission form fields one by one.
