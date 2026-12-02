/** Accept draft placements without trusting match state or participant ownership. */
import { z } from "zod";
import { MAX_DRAFT_MATCHES } from "../../constants/schedule";

const ulid = z.string().ulid();
const matchKey = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9._:-]+$/);
const timestamp = z.number().int().min(0).max(8_640_000_000_000_000);
export const intervalSchema = z
  .object({ start: timestamp, end: timestamp })
  .strict()
  .refine((value) => value.start < value.end);
const entry = z
  .object({
    id: matchKey,
    round: z.number().int().min(1).max(MAX_DRAFT_MATCHES),
    homeTeamId: ulid.nullable(),
    awayTeamId: ulid.nullable(),
    homeSourceMatchId: matchKey.optional(),
    awaySourceMatchId: matchKey.optional(),
    winnerId: ulid.optional(),
    resourceId: ulid,
    start: timestamp,
    end: timestamp,
    status: z.enum(["scheduled", "live", "completed"]).optional(),
    isPinned: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.start < value.end);
const disruption = z
  .object({
    resourceBlackouts: z
      .array(z.object({ resourceId: ulid, window: intervalSchema }).strict())
      .max(100)
      .optional(),
    teamUnavailability: z
      .array(z.object({ teamId: ulid, window: intervalSchema }).strict())
      .max(100)
      .optional(),
  })
  .strict();
const seed = z.number().int().min(0).max(4_294_967_295).default(1);
export const params = z.object({ id: ulid }).strict();
export const generateInput = z.object({ seed }).strict();
export const repairInput = z.object({ seed, disruption }).strict();
export const publishInput = z
  .object({
    revision: z.string().regex(/^[a-f0-9]{64}$/),
    schedule: z.array(entry).min(1).max(MAX_DRAFT_MATCHES),
    disruption: disruption.optional(),
  })
  .strict();
export type PublishInput = z.infer<typeof publishInput>;
export type RepairInput = z.infer<typeof repairInput>;
