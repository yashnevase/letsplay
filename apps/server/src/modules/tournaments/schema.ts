/** Validate tournament writes before opening a transaction. */
import { z } from "zod";
import { env } from "../../config/env";
import { INT_MAX } from "../../constants/booking";
import { MAX_DRAFT_MATCHES, MAX_SCHEDULE_DAYS } from "../../constants/schedule";
import { LOCAL_DAY_MS } from "../../lib/slot-grid";
const id = z.string().ulid();
const date = z.iso.date().transform((value) => new Date(value + "T00:00:00Z"));
const coverUrl = z.union([
  z.literal(""),
  z
    .string()
    .max(180)
    .regex(/^\/images\/[A-Za-z0-9._-]+$/),
  z
    .url({ protocol: /^https$/ })
    .max(180)
    .refine((value) => env.IMAGE_ORIGINS.includes(new URL(value).origin)),
]);
export const params = z.object({ id }).strict();
export const empty = z.object({}).strict();
export const createInput = z
  .object({
    name: z.string().trim().min(1).max(100),
    sportId: id,
    venueId: id.optional(),
    format: z.enum(["round_robin", "knockout"]),
    isPrivate: z.boolean().default(false),
    entryFeePaise: z.number().int().min(0).max(INT_MAX),
    maxTeamsCount: z.number().int().min(2).max(128),
    startsOn: date,
    endsOn: date,
    rules: z.string().trim().max(180),
    coverUrl: coverUrl.default(""),
    matchMinutes: z.number().int().min(30).max(240),
    restMinutes: z.number().int().min(0).max(1440),
  })
  .strict()
  .refine(
    (value) =>
      value.endsOn >= value.startsOn &&
      value.endsOn.getTime() - value.startsOn.getTime() <
        MAX_SCHEDULE_DAYS * LOCAL_DAY_MS,
    { path: ["endsOn"] },
  )
  .refine(
    ({ format, maxTeamsCount }) =>
      format === "knockout" ||
      (maxTeamsCount * (maxTeamsCount - 1)) / 2 <= MAX_DRAFT_MATCHES,
    { path: ["maxTeamsCount"] },
  );
export const registrationInput = z
  .object({
    teamName: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine((value) => !value.startsWith("~")),
    unavailable: z
      .array(
        z
          .object({
            start: z.number().int().nonnegative(),
            end: z.number().int().max(8.64e15),
          })
          .strict()
          .refine((value) => value.start < value.end),
      )
      .max(64)
      .default([]),
  })
  .strict();
const score = z.number().int().min(0).max(999);
export const resultInput = z
  .object({ homeScore: score, awayScore: score })
  .strict();
export type CreateInput = z.infer<typeof createInput>;
export type RegistrationInput = z.infer<typeof registrationInput>;
export type ResultInput = z.infer<typeof resultInput>;
