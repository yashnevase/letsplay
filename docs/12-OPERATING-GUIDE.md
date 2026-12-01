# Operating guide — how to run Codex on this repo and collect the points

## The routine (every phase)
1. **New Codex session per phase** (prompts 1…15). Reason: a fresh context holds only this phase's docs, so it is cheaper, faster, and drifts less than a long session full of old decisions. The repo (AGENTS.md, ADRs, code, tests) is the memory — not the chat.
2. Paste the **standard wrapper**, then the phase prompt (`06-CODEX-PROMPTS.md`). Set the effort shown.
3. For anything over ~3 files, make Codex **plan first**; read the plan; correct it in one message; then say go.
4. Let it run the checks (`typecheck, lint, check:unused, test, build`). Never accept "done" without the output.
5. `npm run evidence:log -- --task … --model … --effort … --skill … --result …`; commit with the `Assisted-by` trailer.
6. Skim the diff yourself for 2 minutes: file sizes, new dependencies, anything outside the prompt's scope. Revert surprises.
7. Tick the phase gate in `05-PHASE-PLAYBOOK.md`.

## When something breaks — let Codex see it itself
Don't describe, screenshot, or screen-record first. Say: *"Use the debugging skill. Reproduce, read logs/dev.log by requestId and the Playwright artifacts, state the root cause with evidence, fix it, add a regression test."* Codex reads the server log, the browser-error reports (`source:client`), test traces, and screenshots it can view — including things your eyes can't catch (silent failed requests, console errors, race timing). Give it the error's reference code if the UI shows one. For a deployed bug, paste the matching log lines from the host, not a screenshot.

## Keeping it from hallucinating or wandering
- **Ground it in files, not memory:** prompts name the docs to read; AGENTS.md rule 15 forbids guessing library APIs. Installed version docs and existing code beat recall.
- **Constrain scope:** the wrapper says "only this prompt", and `11-ROADMAP.md` lists what is off limits. If it proposes extra features, answer "out of scope, log in roadmap".
- **Small tasks with tests:** acceptance tests in each prompt are the truth; a failing test is feedback, not an opinion.
- **Tools enforce hygiene:** knip, lint boundaries, file-size limits, coverage thresholds fail the build, so Codex corrects itself.
- **Use the right agent:** `qa` attacks (cannot edit production code), `security` reviews read-only, `architect` owns schema/ADRs. Separation catches mistakes the builder is blind to.
- **When stuck 2 attempts:** stop, ask Codex to explain the root cause and list 2 options with trade-offs, pick one, continue. Don't loop.
- **Don't polish early:** cosmetics (spacing, copy) wait until Day 3 unless they block a demo.

## Token budget habits
Short root AGENTS.md; point prompts at one doc each (`docs/INDEX.md` says which); low effort for boilerplate/docs/UI wiring, high for auth/payments/schema/review, xhigh only for booking race design and scheduler; parallel subagents only for review/exploration (`max_threads=3`).

## Points map — what to produce, where it lives
| Rubric (pts) | Do this | Proof file |
|---|---|---|
| Lifecycle (30) | all 8 stages with real artifacts: discovery notes → PRD → ADRs → code → tests → review findings → release → CI | `docs/evidence/lifecycle-map.md` (empty cells go under Gaps, never invented) |
| Codex capability (25) | root + nested AGENTS.md, skills, subagents, rules, MCP (Playwright), GitHub Actions — each with one traceable use | `docs/evidence/codex-usage.md` |
| Model/effort discipline (20) | different efforts on different tasks with reasons, logged *as you go* | `docs/evidence/model-routing.md` via `evidence:log` |
| Product + craft (15) | deployed URL, race test, clean small files, CI green | live URL, README badge |
| Originality (10) | real interviews (3–5), organizer walk-in blocking, self-repairing schedules | `docs/discovery/` |

## Day-by-day checkpoints
- **Day 0:** repo public, kit committed, CI running, compose up, logger works.
- **Day 1 end:** deployed walking skeleton (browse → hold → mock-pay → ticket), race test green, ≥8 evidence entries, ADRs verified.
- **Day 2 end:** auth hardened + reviewed, organizer flow, scheduler with property tests, ≥ 3 distinct effort levels in routing, security findings #1.
- **Day 3:** QA attack, review fixes with regression tests, polish top 5 screens, load + Lighthouse numbers, v1.0.0 tag, demo video, evidence assembly, README honest limitations.

## What judges notice
Incremental commits with trailers, a live URL that works without sign-up, numbers that come from saved runs, a visible TEST MODE label, a short honest limitations list, and a repo with no dead files. Practice the 90-second demo twice; warm the server first.
