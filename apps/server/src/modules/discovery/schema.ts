/** Public slugs and query parameters are bounded before database access. */
import { z } from "zod";
import { DEFAULT_PAGE_LIMIT, PAGE_LIMIT } from "../../constants/discovery";
export const slug = z
  .string()
  .min(1)
  .max(191)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const cursor = z
  .string()
  .max(512)
  .regex(/^[A-Za-z0-9_-]+$/)
  .optional();
const limit = z
  .string()
  .regex(/^\d{1,2}$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(PAGE_LIMIT))
  .optional();
export const pageQuery = z.object({ cursor, limit }).strict();
export const venueQuery = pageQuery
  .extend({
    city: slug.optional(),
    sport: slug.optional(),
    q: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^%_\\]+$/)
      .optional(),
    sort: z.enum(["rating", "newest"]).default("rating"),
  })
  .strict();
export const venuePath = z.object({ citySlug: slug, venueSlug: slug }).strict();
export const resourcePath = venuePath.extend({ resourceSlug: slug }).strict();
export const slotPath = z.object({ id: z.string().ulid() }).strict();
export const slotQuery = z.object({ date: z.iso.date() }).strict();
export const empty = z.object({}).strict();
export const pageSize = (value?: number) => value ?? DEFAULT_PAGE_LIMIT;
export type VenueQuery = z.infer<typeof venueQuery>;
