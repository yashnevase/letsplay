/** Build front-end tournament lists from whitelisted public and managed projections. */
import { AppError } from "../../../lib/app-error";
import { ownerScope, type ScheduleActor } from "../../schedules/draft-service";
import { tournamentReads } from "./repository";
function page<T extends { id: string }>(rows: T[], limit: number) {
  return {
    data: rows.slice(0, limit),
    meta: {
      hasMore: rows.length > limit,
      nextCursor: rows.length > limit ? rows[limit - 1]?.id : undefined,
    },
  };
}
export async function list(input: Parameters<typeof tournamentReads.list>[0]) {
  return page(await tournamentReads.list(input), input.limit);
}
export async function detail(slug: string) {
  const result = await tournamentReads.detail(slug);
  if (!result) throw new AppError("NOT_FOUND", 404, "Tournament not found");
  return result;
}
export const tournamentHead = tournamentReads.head;
export async function managed(
  actor: ScheduleActor,
  limit: number,
  cursor?: string,
) {
  return page(
    await tournamentReads.managed(ownerScope(actor), limit, cursor),
    limit,
  );
}
