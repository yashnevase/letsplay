/** Bind portable SQL through Prisma. SQLite stores DateTime coordinates as epoch milliseconds. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma, type PrismaClient } from "@prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";

const sql = readFileSync(
  resolve(__dirname, "../../../prisma/raw/slot-grid.sql"),
  "utf8",
).split("?");
type Timestamp = Date | bigint | number | string;
interface SlotRow {
  id: string;
  slot_minutes: number;
  opens_at_minutes: number;
  closes_at_minutes: number;
  base_price_paise: number;
  peak_price_paise: number | null;
  peak_starts_at_minutes: number | null;
  peak_ends_at_minutes: number | null;
  slot_start: Timestamp | null;
  status: string | null;
  hold_expires_at: Timestamp | null;
}

function milliseconds(value: Timestamp | null) {
  if (value === null) return null;
  return typeof value === "bigint" ? Number(value) : new Date(value).getTime();
}

export function slotRepository(db: PrismaClient = prisma) {
  return async (id: string, start: Date, end: Date) => {
    const bound = (value: Date) =>
      env.DATABASE_PROVIDER === "sqlite" ? value.getTime() : value;
    const rows = await db.$queryRaw<SlotRow[]>(
      Prisma.sql(sql, bound(start), bound(end), id),
    );
    const resource = rows[0];
    if (!resource) return null;
    return {
      slotMinutes: resource.slot_minutes,
      opensAt: resource.opens_at_minutes,
      closesAt: resource.closes_at_minutes,
      price: resource.base_price_paise,
      peakPrice: resource.peak_price_paise,
      peakStart: resource.peak_starts_at_minutes,
      peakEnd: resource.peak_ends_at_minutes,
      occupied: rows.flatMap((row) => {
        const start = milliseconds(row.slot_start);
        return start === null
          ? []
          : [
              {
                start,
                status: row.status,
                expires: milliseconds(row.hold_expires_at),
              },
            ];
      }),
    };
  };
}
