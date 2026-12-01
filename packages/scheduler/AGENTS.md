# packages/scheduler — rules for this folder
Pure TypeScript. No imports from `apps/*`, no `fs`/`http`/DB, no `Date.now()`, no `Math.random()` (inject `now` and `seed`).
Public API: `generate`, `validateSchedule`, `repair`. The validator must not import generator internals. Property tests required (see `tournament-scheduler` skill).
