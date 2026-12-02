/** Keep preferences observable without blocking a valid publication. */
import { MINUTE } from "./problem";
import { appearances, type Participants } from "./validate-constraints";
import type { Match, Problem, Schedule, Violation } from "./types";

function soft(code: string, message: string, matchIds?: string[]): Violation {
  return { severity: "soft", code, message, matchIds };
}

function homeBalance(team: string, matches: Match[]) {
  const home = matches.filter((match) => match.homeTeamId === team).length;
  const away = matches.filter((match) => match.awayTeamId === team).length;
  if (Math.abs(home - away) <= 1) return [];
  return [
    soft(
      "HOME_AWAY_BALANCE",
      `Team ${team} has ${home} home and ${away} away fixtures.`,
      matches.map(({ id }) => id),
    ),
  ];
}

function unevenRest(team: string, matches: Match[], tolerance: number) {
  if (matches.length < 3) return [];
  const gaps = matches
    .slice(1)
    .map((next, index) => next.start - (matches[index]?.end ?? next.start));
  if (Math.max(...gaps) - Math.min(...gaps) <= tolerance) return [];
  return [
    soft(
      "UNEVEN_REST",
      `Team ${team} has uneven gaps between fixtures.`,
      matches.map(({ id }) => id),
    ),
  ];
}

export function scheduleWarnings(
  problem: Problem,
  schedule: Schedule,
  participants: Participants,
) {
  const by = appearances(schedule, participants);
  const warnings: Violation[] = [];
  const tolerance = (problem.restMinutes + problem.matchMinutes) * MINUTE;
  for (const [team, matches] of by.teams) {
    if (problem.format !== "round_robin") continue;
    warnings.push(
      ...homeBalance(team, matches),
      ...unevenRest(team, matches, tolerance),
    );
  }
  const counts = [...by.resources.values()].map((matches) => matches.length);
  if (counts.length > 1 && Math.max(...counts) - Math.min(...counts) > 1)
    warnings.push(
      soft(
        "COURT_BALANCE",
        "Scheduled fixtures are spread unevenly across the courts in use.",
      ),
    );
  return warnings;
}
