/** Bound public lists and validate LFG writes. */
import { z } from "zod";
export const id = z.string().ulid();
export const instant = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));
export const page = z
  .object({
    cursor: id.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
export const empty = z.object({}).strict();
export const params = z.object({ id }).strict();
export const decisionParams = z.object({ id, userId: id }).strict();
export const username = z
  .object({ username: z.string().min(1).max(80) })
  .strict();
export const listInput = page.extend({
  sport: id.optional(),
  city: id.optional(),
  from: instant.optional(),
});
export const postInput = z
  .object({
    sportId: id,
    cityId: id,
    venueId: id.optional(),
    startsAt: instant,
    spotsTotalCount: z.number().int().min(1).max(50),
    note: z
      .string()
      .trim()
      .min(1)
      .max(180)
      .refine(
        (value) => !/(?:\d[ .()-]*){7,}|\S+@\S+\.\S+/.test(value),
        "Keep phone numbers and email addresses out of public notes",
      ),
  })
  .strict();
export const decision = z
  .object({ decision: z.enum(["accepted", "declined"]) })
  .strict();
export type PostInput = z.infer<typeof postInput>;
export type ListInput = z.infer<typeof listInput>;
