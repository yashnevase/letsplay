/** Drive repair with a tournament-scale closure and small cases with known minimum moves. */
import { describe, expect, it } from "vitest";
import {
  generate,
  repair,
  validateSchedule,
  type Match,
  type Problem,
} from "./index";

const MINUTE = 60_000;
const START = 1_800_000_000_000;
const END = START + 72 * 60 * MINUTE;
const SEEDS = [0, 5, 409, 1222];
describe("repair", () => {
  it.each(SEEDS)(
    "keeps completed and pinned matches at their placements after a court closes (seed %i)",
    (seed) => {
      const step = 45 * MINUTE;
      const starts = Array.from(
        { length: (END - START) / step },
        (_, index) => START + index * step,
      );
      const problem: Problem = {
        teams: Array.from({ length: 16 }, (_, index) => ({
          id: `team${index}`,
        })),
        resources: Array.from({ length: 3 }, (_, index) => ({
          id: `court${index + 1}`,
          windows: [{ start: START, end: END }],
          allowedStarts: starts,
        })),
        format: "round_robin",
        matchMinutes: 45,
        restMinutes: 90,
      };
      const generated = generate(problem, { seed, now: START });
      if (!generated.ok) throw new Error(JSON.stringify(generated.infeasible));
      const pin = generated.schedule.find(
        ({ round, resourceId }) => round > 2 && resourceId === "court1",
      );
      const original = generated.schedule.map((match): Match => ({
        ...match,
        status: match.round <= 2 ? "completed" : "scheduled",
        isPinned: match.id === pin?.id,
      }));
      const frozen = original.filter(
        ({ status, isPinned }) => status === "completed" || isPinned,
      );
      const cutoff = Math.max(
        ...frozen
          .filter(({ status }) => status === "completed")
          .map(({ end }) => end),
      );
      const blackout = { start: cutoff, end: END };
      const disruption = {
        resourceBlackouts: [{ resourceId: "court2", window: blackout }],
      };
      const result = repair(problem, original, disruption, {
        seed,
        now: cutoff,
      });
      if (!result.ok) throw new Error(JSON.stringify(result.infeasible));
      const revised = {
        ...problem,
        resources: problem.resources.map((resource) =>
          resource.id === "court2"
            ? { ...resource, blackouts: [blackout] }
            : resource,
        ),
      };
      expect(result.schedule).toHaveLength(120);
      expect(
        validateSchedule(revised, result.schedule).filter(
          ({ severity }) => severity === "hard",
        ),
      ).toEqual([]);
      expect(
        result.schedule.filter(
          ({ status, isPinned }) => status === "completed" || isPinned,
        ),
      ).toEqual(frozen);
      const closedCourt = original.filter(
        ({ resourceId, end }) => resourceId === "court2" && end > cutoff,
      );
      expect(closedCourt.length).toBeGreaterThan(0);
      expect(result.moved.map(({ matchId }) => matchId)).toEqual(
        closedCourt.map(({ id }) => id),
      );
      expect(
        repair(problem, original, disruption, { seed, now: cutoff }),
      ).toEqual(result);
    },
  );

  it("uses the fewest moves when fixing a conflict requires displacing an unaffected match", () => {
    const { problem, schedule } = threeTeams();
    const blocked = { start: START, end: START + 30 * MINUTE };
    const current = {
      ...problem,
      teams: [{ id: "a", unavailable: [blocked] }, { id: "b" }, { id: "c" }],
    };
    const result = repair(current, schedule, {}, { seed: 71, now: START });
    if (!result.ok) throw new Error(JSON.stringify(result.infeasible));
    expect(result.moved.map(({ matchId }) => matchId)).toEqual([
      "first",
      "last",
    ]);
    expect(
      validateSchedule(current, result.schedule).filter(
        ({ severity }) => severity === "hard",
      ),
    ).toEqual([]);
  });

  it("reports a frozen conflict and preserves the previous draft", () => {
    const { problem, schedule } = threeTeams();
    const baseline = schedule.map((match) => ({
      ...match,
      isPinned: match.id === "first",
    }));
    const snapshot = structuredClone(baseline);
    const disruption = {
      resourceBlackouts: [
        { resourceId: "court", window: { start: START, end: END } },
      ],
    };
    expect(repair(problem, baseline, disruption, { seed: 7 })).toMatchObject({
      ok: false,
      moved: [],
      infeasible: [
        expect.objectContaining({ code: "FROZEN_CONFLICT" }),
        expect.objectContaining({ code: "RESOURCE_BLACKOUT" }),
      ],
    });
    expect(baseline).toEqual(snapshot);
  });

  it("reports that no court capacity remains when an entire court closes", () => {
    const { problem, schedule } = threeTeams();
    const disruption = {
      resourceBlackouts: [
        { resourceId: "court", window: { start: START, end: END } },
      ],
    };
    expect(repair(problem, schedule, disruption, { seed: 7 })).toMatchObject({
      ok: false,
      moved: [],
      infeasible: [{ code: "COURT_CAPACITY" }],
    });
  });
});

function threeTeams() {
  const step = 30 * MINUTE;
  const starts = [START, START + step, START + 2 * step];
  const problem: Problem = {
    teams: ["a", "b", "c"].map((id) => ({ id })),
    resources: [
      {
        id: "court",
        windows: [{ start: START, end: START + 3 * step }],
        allowedStarts: starts,
      },
    ],
    format: "round_robin",
    matchMinutes: 30,
    restMinutes: 0,
  };
  const schedule: Match[] = [
    {
      id: "first",
      round: 1,
      homeTeamId: "a",
      awayTeamId: "b",
      resourceId: "court",
      start: START,
      end: START + step,
    },
    {
      id: "middle",
      round: 2,
      homeTeamId: "a",
      awayTeamId: "c",
      resourceId: "court",
      start: START + step,
      end: START + 2 * step,
    },
    {
      id: "last",
      round: 3,
      homeTeamId: "b",
      awayTeamId: "c",
      resourceId: "court",
      start: START + 2 * step,
      end: START + 3 * step,
    },
  ];
  return { problem, schedule };
}
