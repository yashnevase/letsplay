/** Build and repair the phase-seven example against a reproducible UTC court grid. */
import { writeFileSync } from "node:fs";
import scheduler from "../packages/scheduler/dist/index.js";

const { generate, repair, validateSchedule } = scheduler;
const startsAt = Date.UTC(2027, 0, 23, 3, 30);
const minute = 60_000;
const duration = 45 * minute;
const endsAt = startsAt + 72 * 60 * minute;
const allowedStarts = Array.from(
  { length: (endsAt - startsAt) / duration },
  (_, index) => startsAt + index * duration,
);
const problem = {
  format: "round_robin",
  teams: Array.from({ length: 16 }, (_, index) => ({
    id: `Team ${index + 1}`,
  })),
  resources: Array.from({ length: 3 }, (_, index) => ({
    id: `Court ${index + 1}`,
    windows: [{ start: startsAt, end: endsAt }],
    allowedStarts,
  })),
  matchMinutes: 45,
  restMinutes: 90,
};
const seed = 42;

function requireSchedule(result) {
  if (!result.ok)
    throw new Error(result.infeasible.map(({ message }) => message).join("\n"));
  return result;
}

const original = requireSchedule(generate(problem, { seed, now: startsAt }));
const schedule = original.schedule.map((match) =>
  match.round <= 2 ? { ...match, status: "completed" } : match,
);
const locked = schedule.filter(({ status }) => status === "completed");
const now = Math.max(...locked.map(({ end }) => end));
const closure = { start: now, end: endsAt };
const revised = {
  ...problem,
  locked,
  resources: problem.resources.map((court) =>
    court.id === "Court 2" ? { ...court, blackouts: [closure] } : court,
  ),
};

const result = requireSchedule(
  repair(
    { ...problem, locked },
    schedule,
    { resourceBlackouts: [{ resourceId: "Court 2", window: closure }] },
    { seed, now },
  ),
);
const violations = validateSchedule(revised, result.schedule);
const hard = violations.filter(({ severity }) => severity === "hard");
if (hard.length) throw new Error(JSON.stringify(hard));

const regenerated = requireSchedule(generate(revised, { seed, now }));
const previous = new Map(schedule.map((match) => [match.id, match]));
const freshMoves = regenerated.schedule.filter((match) => {
  const before = previous.get(match.id);
  return (
    before?.start !== match.start || before.resourceId !== match.resourceId
  );
}).length;
if (!result.moved.length || result.moved.length > freshMoves)
  throw new Error(
    "Expected a non-empty repair no larger than regenerating the schedule",
  );

const affected = new Set();
for (const { matchId } of result.moved) {
  const fixture = previous.get(matchId);
  affected.add(fixture.homeTeamId);
  affected.add(fixture.awayTeamId);
}
const output = [
  "LetsPlay tournament scheduler demo",
  `16 teams / 3 courts / 45-minute matches / 90-minute team rest / seed ${seed}`,
  `${schedule.length} fixtures, ${locked.length} completed matches retained (rounds 1 and 2)`,
  `Court 2 closed from ${new Date(now).toISOString()} through ${new Date(endsAt).toISOString()}`,
  `${result.moved.length} matches moved (regeneration would move ${freshMoves})`,
  `${affected.size} teams affected: ${[...affected].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).join(", ")}`,
  `${hard.length} hard violations`,
  `${violations.length - hard.length} soft warnings (rest or court balance preferences)`,
].join("\n");
writeFileSync(
  new URL("../docs/evidence/scheduler-demo.txt", import.meta.url),
  output + "\n",
);
console.log(output);
