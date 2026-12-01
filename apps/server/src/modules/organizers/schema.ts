/** Bound organizer requests and leave role and ownership out of client-controlled input. */
import { z } from "zod";

export const apply = z
  .object({
    orgName: z.string().trim().min(1).max(120),
    message: z.string().trim().min(1).max(190),
  })
  .strict();
export const limits = z
  .object({
    maxVenuesCount: z.number().int().min(0).max(10_000),
    maxActiveTournamentsCount: z.number().int().min(0).max(10_000),
    maxTeamsPerTournamentCount: z.number().int().min(2).max(1024),
  })
  .strict();
export const review = z.discriminatedUnion("decision", [
  z
    .object({
      decision: z.literal("approved"),
      note: z.string().trim().max(190),
      limits: limits.optional(),
    })
    .strict(),
  z
    .object({
      decision: z.literal("rejected"),
      note: z.string().trim().min(1).max(190),
    })
    .strict(),
]);
export const applicationParams = z.object({ id: z.string().ulid() }).strict();
export const organizerParams = z.object({ userId: z.string().ulid() }).strict();
export type Limits = z.infer<typeof limits>;
export type Review = z.infer<typeof review>;
