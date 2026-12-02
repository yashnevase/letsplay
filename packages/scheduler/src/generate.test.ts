/** Exercise seeded generation and review hostile drafts independently of search. */
import { describe, expect, it } from "vitest";
import { generate, validateSchedule, type Problem } from "./index";
import { pairings } from "./pairings";

const MINUTE = 60_000;
const START = 1_800_000_000_000;

function tournament(teams: number, format: Problem["format"]): Problem {
  const matchMinutes = 30;
  const starts = Array.from(
    { length: 100 },
    (_, index) => START + index * matchMinutes * MINUTE,
  );
  return {
    teams: Array.from({ length: teams }, (_, index) => ({ id: `t${index}` })),
    resources: Array.from({ length: 3 }, (_, index) => ({
      id: `court${index}`,
      windows: [{ start: START, end: START + 100 * matchMinutes * MINUTE }],
      allowedStarts: starts,
    })),
    format,
    matchMinutes,
    restMinutes: 45,
  };
}

describe("generate", () => {
  it.each(["round_robin", "knockout"] as const)(
    "returns repeatable, valid %s schedules across seeds and team counts",
    (format) => {
      for (let teams = 2; teams <= 12; teams++) {
        const problem = tournament(teams, format);
        for (const seed of [0, 19, 72]) {
          const options = { seed, now: START + MINUTE };
          const result = generate(problem, options);
          expect(result.ok).toBe(true);
          if (!result.ok) throw new Error(JSON.stringify(result.infeasible));
          expect(result.schedule).toHaveLength(
            format === "round_robin" ? (teams * (teams - 1)) / 2 : teams - 1,
          );
          expect(
            result.schedule.every((match) => match.start >= options.now),
          ).toBe(true);
          expect(
            validateSchedule(problem, result.schedule).filter(
              ({ severity }) => severity === "hard",
            ),
          ).toEqual([]);
          expect(generate(problem, options)).toEqual(result);
        }
      }
    },
  );

  it("reports court capacity and rest limits separately", () => {
    const problem = tournament(4, "round_robin");
    const [court] = problem.resources;
    if (!court) throw new Error("Expected a court");
    expect(
      generate(
        { ...problem, resources: [{ ...court, allowedStarts: [START] }] },
        { seed: 1 },
      ),
    ).toMatchObject({ ok: false, infeasible: [{ code: "COURT_CAPACITY" }] });
    expect(
      generate(
        {
          ...problem,
          restMinutes: 12 * 60,
          resources: problem.resources.map((resource) => ({
            ...resource,
            allowedStarts: [START, START + 30 * MINUTE],
          })),
        },
        { seed: 1 },
      ),
    ).toMatchObject({
      ok: false,
      infeasible: [{ code: "TEAM_REST_CAPACITY" }],
    });
  });

  it("carries a known knockout winner into the next fixture and keeps the feeder fixed", () => {
    const problem = tournament(5, "knockout");
    const first = generate(problem, { seed: 1 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const feeder = first.schedule.find((match) => match.round === 1);
    if (!feeder?.homeTeamId)
      throw new Error("Expected a bracket entry with a direct team");
    const locked = {
      ...feeder,
      winnerId: feeder.homeTeamId,
      status: "completed" as const,
    };
    const result = generate({ ...problem, locked: [locked] }, { seed: 2 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.schedule).toContainEqual(locked);
    const next = result.schedule.find(
      (match) =>
        match.homeSourceMatchId === locked.id ||
        match.awaySourceMatchId === locked.id,
    );
    expect([next?.homeTeamId, next?.awayTeamId]).toContain(locked.winnerId);
  });
});

describe("validateSchedule", () => {
  it("checks fixture coverage before scanning placements", () => {
    const problem = tournament(4, "round_robin");
    const result = generate(problem, { seed: 19 });
    if (!result.ok) throw new Error("Expected a valid draft");
    const [first, second] = result.schedule;
    if (!first || !second) throw new Error("Expected two matches");
    const duplicate = { ...first, id: second.id, end: first.end + MINUTE };
    const draft = [first, duplicate, ...result.schedule.slice(2, -1)];
    const codes = validateSchedule(problem, draft).map(({ code }) => code);
    expect(codes).toEqual(
      expect.arrayContaining([
        "FIXTURE_COUNT",
        "REPEATED_PAIR",
        "ROUND_OVERBOOKED",
      ]),
    );
    expect(codes).not.toContain("RESOURCE_OVERLAP");
  });

  it("bounds hard violations for a full 64-team draft submitted at one instant", () => {
    const problem = tournament(64, "round_robin");
    const schedule = pairings(problem).fixtures.map((fixture) => ({
      ...fixture,
      resourceId: "court0",
      start: START,
      end: START + MINUTE * problem.matchMinutes,
    }));
    expect(schedule).toHaveLength(2016);
    const violations = validateSchedule(problem, schedule);
    expect(violations.length).toBeLessThanOrEqual(40);
    expect(violations).toContainEqual(
      expect.objectContaining({ severity: "hard", code: "RESOURCE_OVERLAP" }),
    );
  });

  it("returns unbalanced home and away appearances as a soft warning", () => {
    const problem = tournament(4, "round_robin");
    const result = generate(problem, { seed: 19 });
    if (!result.ok) throw new Error("Expected a valid draft");
    const draft = result.schedule.map((match) =>
      match.awayTeamId === "t0"
        ? {
            ...match,
            homeTeamId: match.awayTeamId,
            awayTeamId: match.homeTeamId,
          }
        : match,
    );
    const issues = validateSchedule(problem, draft);
    expect(issues.some(({ severity }) => severity === "hard")).toBe(false);
    expect(issues).toContainEqual(
      expect.objectContaining({ code: "HOME_AWAY_BALANCE", severity: "soft" }),
    );
  });
});
