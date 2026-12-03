/** Author decisions lock the parent and atomically claim one remaining place. */
import { unitOfWork } from "../../lib/prisma";
import { AppError } from "../../lib/app-error";
import { communityRepository } from "./repository";
import { invalidateHome } from "../home/service";
import type { PostInput, ListInput } from "./schema";
const read = communityRepository();
const transact = unitOfWork(communityRepository);
const missing = () => new AppError("NOT_FOUND", 404, "Not found");
export async function listGames(input: ListInput) {
  const rows = await read.games({
    ...input,
    from: new Date(Math.max(Date.now(), input.from?.getTime() ?? 0)),
  });
  return {
    data: rows.slice(0, input.limit).map((row) => ({
      ...row,
      spotsLeft: row.spotsTotalCount - row.spotsFilledCount,
    })),
    meta: {
      hasMore: rows.length > input.limit,
      nextCursor:
        rows.length > input.limit ? rows[input.limit - 1]?.id : undefined,
    },
  };
}
export const profileHead = read.profileHead;
export async function profile(username: string) {
  const row = await read.profile(username);
  if (!row) throw missing();
  const { _count, ...profile } = row;
  return {
    ...profile,
    stats: {
      gamesBooked: _count.bookings,
      tournamentsPlayed: _count.registrations,
    },
  };
}
export async function createGame(authorId: string, input: PostInput) {
  const row = await transact(async (repo) => {
    if (input.startsAt <= new Date())
      throw new AppError("VALIDATION", 400, "Choose a future game time");
    if (!(await repo.city(input.cityId)) || !(await repo.sport(input.sportId)))
      throw missing();
    if (input.venueId && !(await repo.venue(input.venueId, input.cityId)))
      throw missing();
    return repo.create({ ...input, authorId });
  });
  invalidateHome();
  return row;
}
export function requestPlace(id: string, userId: string) {
  return transact(async (repo) => {
    if (!(await repo.lock(id)).count) throw missing();
    const post = await repo.post(id);
    const existing = await repo.entry(id, userId);
    if (existing) return existing;
    if (post.authorId === userId)
      throw new AppError(
        "VALIDATION",
        400,
        "Authors cannot join their own game",
      );
    if (post.status !== "open" || post.startsAt <= new Date())
      throw new AppError("INVALID_STATE", 409, "Game is closed");
    if (!(await repo.publicGame(id))) throw missing();
    return repo.join(id, userId);
  });
}
export async function decidePlace(
  id: string,
  authorId: string,
  userId: string,
  status: "accepted" | "declined",
) {
  const row = await transact(async (repo) => {
    if (!(await repo.lock(id, authorId)).count) throw missing();
    const request = await repo.entry(id, userId);
    if (!request) throw missing();
    if (request.status === status) return request;
    if (request.status !== "pending")
      throw new AppError("CONFLICT", 409, "Request already decided");
    const post = await repo.post(id);
    if (post.startsAt <= new Date() || post.status === "closed")
      throw new AppError("INVALID_STATE", 409, "Game is closed");
    if (status === "accepted" && !(await repo.reserve(id)).count)
      throw new AppError("CAPACITY_FULL", 409, "Game is full");
    const updated = await repo.decide(request.id, status);
    if (status === "accepted") await repo.closeFilled(id);
    await repo.audit(authorId, request.id, status);
    return updated;
  });
  invalidateHome();
  return row;
}
export async function listRequests(
  id: string,
  authorId: string,
  limit: number,
  cursor?: string,
) {
  if (!(await read.ownedGame(id, authorId))) throw missing();
  return read.requests(id, limit, cursor);
}
export async function closeGame(id: string, authorId: string) {
  const row = await transact(async (repo) => {
    if (!(await repo.lock(id, authorId)).count) throw missing();
    const row = await repo.close(id);
    await repo.auditClose(authorId, id);
    return row;
  });
  invalidateHome();
  return row;
}
