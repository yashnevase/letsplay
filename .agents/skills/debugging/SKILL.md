---
name: debugging
description: Use whenever something is broken, failing, slow, or "looks wrong". Gives the evidence-first loop: reproduce, read logs by request id, inspect browser errors and traces, fix root cause, add a regression test.
---

# Debugging loop (evidence first — never guess)

## Where the evidence is (read these yourself before asking the human)
| Symptom | Look here |
|---|---|
| API error / 500 / wrong data | `logs/dev.log` (JSON lines; filter with `jq 'select(.requestId=="…")' logs/dev.log`). Every error line has `requestId, route, status, code, stack`. Responses carry the same `requestId` in the error envelope |
| Something wrong only in the browser (blank screen, failed fetch, console error) | `logs/dev.log` lines with `"source":"client"` — the web app's error boundary and `window.onerror` post to `POST /api/v1/client-errors` (rate limited, sanitized) |
| UI looks wrong / flow breaks | run the Playwright journey; read `test-results/` (screenshots, video, trace, console + failed-network log). View screenshots with the image viewer — you can see what the human sees |
| Test fails | run only that test with full output; read the assertion diff |
| Race / slow endpoint | `scripts/race-test.mjs` / `scripts/load-test.mjs` output + `EXPLAIN` of the query |
| DB state | `npm run db:studio` (Prisma Studio) or a repository test that dumps rows |
| Deployed bug | host log stream (CLI/dashboard) filtered by `requestId`; if you cannot access it, ask the human to paste the matching lines, not a screenshot |

## Loop
1. **Reproduce** with the smallest command or Playwright step. Write it down.
2. **Read** the evidence above. State the root cause in one sentence with the log line or stack frame that proves it.
3. **Fix the cause**, not the symptom. No blanket try/catch, no retries to hide flakiness.
4. **Add a regression test** that fails before the fix.
5. Re-run typecheck, lint, check:unused, tests; log with `evidence:log` (task = "fix: …", result = root cause).
6. If two attempts fail: stop, list hypotheses with evidence for/against, ask the human one precise question.

## Logging rules while fixing
Add structured log fields (`requestId`, ids, counts), not `console.log`. Remove temporary debug logging before commit. Never log secrets.
