/** Keysets are bound to their filters and remain usable when an anchor is deleted. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../lib/app-error";

const shape = z.object({
  id: z.string().ulid(),
  rating: z.number().finite().optional(),
  scope: z.string(),
});
export type Anchor = { id: string; rating?: number };

export function pageScope(parts: unknown[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("base64url");
}

export function readCursor(
  value: string | undefined,
  scope: string,
  ranked = false,
): Anchor | undefined {
  if (!value) return;
  try {
    const data = shape.parse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8")),
    );
    if (data.scope === scope && (!ranked || data.rating !== undefined))
      return data;
  } catch {
    // Treat invalid encoding and schema failures as one public validation error.
  }
  throw new AppError("VALIDATION", 400, "Invalid pagination cursor");
}

export function paginate<T extends { id: string; ratingAvg?: number }>(
  rows: T[],
  limit: number,
  scope: string,
) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  const nextCursor =
    hasMore && last
      ? Buffer.from(
          JSON.stringify({
            id: last.id,
            rating: last.ratingAvg,
            scope,
          }),
        ).toString("base64url")
      : undefined;
  return { data, meta: { hasMore, nextCursor } };
}
