/** Record immutable results and award the winner in the same transaction. */
import { AppError } from "../../lib/app-error";
import { ownerScope, type ScheduleActor } from "../schedules/draft-service";
import { lockTournament, missingTournament } from "./service";
import type { ResultInput } from "./schema";
import type { TournamentRepository } from "./repository";
import { tournamentTransaction } from "./transaction-service";

type Fixture = Awaited<ReturnType<TournamentRepository["matches"]>>[number];
function champions(matches: Fixture[], knockout: boolean) {
  if (knockout) {
    const final = matches.at(-1)!;
    return [
      final.homeScore! > final.awayScore!
        ? final.homeRegistrationId!
        : final.awayRegistrationId!,
    ];
  }
  const table = new Map<string, { points: number; difference: number }>();
  for (const match of matches) {
    const home = match.homeScore!;
    const away = match.awayScore!;
    for (const [id, scored, allowed] of [
      [match.homeRegistrationId!, home, away],
      [match.awayRegistrationId!, away, home],
    ] as const) {
      const row = table.get(id) ?? { points: 0, difference: 0 };
      row.points += scored > allowed ? 3 : scored === allowed ? 1 : 0;
      row.difference += scored - allowed;
      table.set(id, row);
    }
  }
  const sorted = [...table].sort(
    ([, a], [, b]) => b.points - a.points || b.difference - a.difference,
  );
  const leader = sorted[0]?.[1];
  return sorted
    .filter(
      ([, row]) =>
        row.points === leader?.points && row.difference === leader.difference,
    )
    .map(([id]) => id);
}

async function finish(
  repo: TournamentRepository,
  tournamentId: string,
  matches: Fixture[],
  knockout: boolean,
) {
  const people = await repo.recipients(champions(matches, knockout));
  const now = new Date();
  for (const id of new Set(people.map((person) => person.userId)))
    await repo.award(id, tournamentId, "tournament_winner", now);
  await repo.setStatus(tournamentId, "completed");
}

async function save(
  repo: TournamentRepository,
  match: Fixture,
  input: ResultInput,
  knockout: boolean,
) {
  if (!match.homeRegistrationId || !match.awayRegistrationId)
    throw new AppError("INVALID_STATE", 409, "Both teams must be resolved");
  if (knockout && input.homeScore === input.awayScore)
    throw new AppError("VALIDATION", 400, "Knockout results require a winner");
  const updated = await repo.score(match.id, input.homeScore, input.awayScore);
  if (knockout) {
    const winner =
      input.homeScore > input.awayScore
        ? match.homeRegistrationId
        : match.awayRegistrationId;
    await repo.advance(match.tournamentId, match.id, winner);
  }
  return updated;
}

/** Record a result, advance the bracket and finish only after every fixture has a result. */
export async function enterResult(
  actor: ScheduleActor,
  id: string,
  input: ResultInput,
) {
  const ownerId = ownerScope(actor);
  const scope = await tournamentTransaction(async (repo) =>
    repo.matchScope(id, ownerId),
  );
  if (!scope) throw missingTournament();
  return tournamentTransaction(async (repo) => {
    const row = await lockTournament(repo, scope.tournamentId, ownerId);
    const matches = await repo.matches(row.id);
    const match = matches.find((item) => item.id === id);
    if (!match) throw missingTournament();
    if (match.status === "completed") {
      if (
        match.homeScore !== input.homeScore ||
        match.awayScore !== input.awayScore
      )
        throw new AppError(
          "CONFLICT",
          409,
          "Match already has a different result",
        );
      return { match, tournamentStatus: row.status };
    }
    if (row.status !== "scheduled" && row.status !== "live")
      throw new AppError("INVALID_STATE", 409, "Tournament is not in play");
    const knockout = row.format === "knockout";
    const saved = await save(repo, match, input, knockout);
    const complete = matches.every(
      (item) => item.id === id || item.status === "completed",
    );
    if (complete)
      await finish(
        repo,
        row.id,
        matches.map((item) => (item.id === id ? saved : item)),
        knockout,
      );
    else if (row.status !== "live") await repo.setStatus(row.id, "live");
    await repo.audit(actor.id, row.id, "tournament:result");
    return { match: saved, tournamentStatus: complete ? "completed" : "live" };
  });
}
