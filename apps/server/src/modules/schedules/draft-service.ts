/** Build proposed fixtures from trusted facts without writing matches or bookings. */
import { createHash } from "node:crypto";
import {
  generate,
  repair,
  validateSchedule,
  type Disruption,
  type Problem,
  type Schedule,
  type Violation,
} from "@letsplay/scheduler";
import { permissionMap, type Permission, type Role } from "@letsplay/shared";
import { AppError } from "../../lib/app-error";
import { scheduleContext } from "./context-service";
import {
  scheduleRepository,
  type ScheduleRepository,
  type TournamentFacts,
} from "./repository";
import type { RepairInput } from "./schema";

export type ScheduleActor = { id: string; role: Role };
const read = scheduleRepository();

export function ownerScope(actor: ScheduleActor) {
  return (permissionMap[actor.role] as readonly Permission[]).includes(
    "tournament:manage:any",
  )
    ? undefined
    : actor.id;
}

export async function loadTournament(
  repo: ScheduleRepository,
  id: string,
  ownerId?: string,
) {
  const tournament = await repo.tournament(id, ownerId);
  if (!tournament) throw new AppError("NOT_FOUND", 404, "Tournament not found");
  if (tournament.status === "completed" || tournament.status === "cancelled")
    throw new AppError("INVALID_STATE", 409, "Tournament is closed");
  return tournament;
}

/** Snapshot identity prevents a draft from overwriting intervening publications or results. */
export function scheduleRevision(tournament: TournamentFacts) {
  return createHash("sha256")
    .update(JSON.stringify(tournament.matches))
    .digest("hex");
}

export function withDisruption(
  problem: Problem,
  disruption: Disruption = {},
): Problem {
  const courts = new Map(
    problem.resources.map((resource) => [
      resource.id,
      [...(resource.blackouts ?? [])],
    ]),
  );
  const teams = new Map(
    problem.teams.map((team) => [team.id, [...(team.unavailable ?? [])]]),
  );
  for (const { resourceId, window } of disruption.resourceBlackouts ?? []) {
    const windows = courts.get(resourceId);
    if (!windows)
      throw new AppError("VALIDATION", 400, "Unknown tournament court");
    windows.push(window);
  }
  for (const { teamId, window } of disruption.teamUnavailability ?? []) {
    const windows = teams.get(teamId);
    if (!windows)
      throw new AppError("VALIDATION", 400, "Unknown tournament team");
    windows.push(window);
  }
  return {
    ...problem,
    resources: problem.resources.map((resource) => ({
      ...resource,
      blackouts: courts.get(resource.id),
    })),
    teams: problem.teams.map((team) => ({
      ...team,
      unavailable: teams.get(team.id),
    })),
  };
}

export function assertValid(
  problem: Problem,
  schedule: Schedule,
  extra: Violation[] = [],
) {
  const violations = [...validateSchedule(problem, schedule), ...extra];
  const hard = violations.filter((item) => item.severity === "hard");
  if (hard.length)
    throw new AppError(
      "SCHEDULE_INVALID",
      409,
      "Schedule has hard violations",
      { violations: hard },
    );
  return violations;
}

export async function generateDraft(
  id: string,
  actor: ScheduleActor,
  seed: number,
) {
  const tournament = await loadTournament(read, id, ownerScope(actor));
  if (tournament.matches.length)
    throw new AppError(
      "INVALID_STATE",
      409,
      "Use repair for a published schedule",
    );
  const now = new Date();
  const { problem } = await scheduleContext(read, tournament, now, true);
  const result = generate(problem, { seed, now: now.getTime() });
  if (!result.ok)
    throw new AppError(
      "SCHEDULE_INFEASIBLE",
      409,
      "No schedule could be generated",
      { infeasible: result.infeasible },
    );
  return {
    revision: scheduleRevision(tournament),
    schedule: result.schedule,
    warnings: assertValid(problem, result.schedule),
  };
}

export async function repairDraft(
  id: string,
  actor: ScheduleActor,
  { seed, disruption }: RepairInput,
) {
  const tournament = await loadTournament(read, id, ownerScope(actor));
  if (!tournament.matches.length)
    throw new AppError(
      "INVALID_STATE",
      409,
      "Publish a schedule before repairing it",
    );
  const now = new Date();
  const { problem, published } = await scheduleContext(
    read,
    tournament,
    now,
    true,
  );
  const disrupted = withDisruption(problem, disruption);
  const result = repair(problem, published, disruption, {
    seed,
    now: now.getTime(),
  });
  if (!result.ok)
    throw new AppError(
      "SCHEDULE_INFEASIBLE",
      409,
      "Published fixtures could not be repaired",
      { infeasible: result.infeasible },
    );
  const warnings = assertValid(disrupted, result.schedule);
  return {
    revision: scheduleRevision(tournament),
    schedule: result.schedule,
    disruption,
    moved: result.moved,
    unchanged: published.length - result.moved.length,
    violations: warnings,
    warnings,
  };
}
