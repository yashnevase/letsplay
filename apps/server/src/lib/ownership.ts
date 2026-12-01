/** Hide private entities when the caller lacks ownership. */
import { AppError } from "./app-error";

export function requireOwned<T extends { userId: string }>(
  record: T | null,
  userId: string,
): T {
  if (!record || record.userId !== userId)
    throw new AppError("NOT_FOUND", 404, "Not found");
  return record;
}
