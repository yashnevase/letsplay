/** Restrict editorial links, placement, and publish windows. */
import { z } from "zod";
import { env } from "../../config/env";
import { id, instant } from "../community/schema";
const image = z
  .string()
  .max(180)
  .refine((url) => /^\/images\/[A-Za-z0-9._-]+$/.test(url) || safeImage(url));
function safeImage(url: string) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      env.IMAGE_ORIGINS.includes(parsed.origin)
    );
  } catch {
    return false;
  }
}
const scope = z.enum(["global", "venue", "tournament"]);
const target = z
  .object({ scope: scope.default("global"), targetId: id.optional() })
  .strict();
const scoped = (data: z.infer<typeof target>) =>
  data.scope === "global" ? !data.targetId : !!data.targetId;
export const announcementQuery = target.refine(scoped);
const content = {
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(180),
  isPinned: z.boolean(),
  startsAt: instant,
  endsAt: instant.nullable(),
};
export const announcementInput = target
  .extend({
    ...content,
    isPinned: content.isPinned.default(false),
    endsAt: content.endsAt.default(null),
  })
  .refine(scoped)
  .refine((x) => !x.endsAt || x.endsAt > x.startsAt);
const bannerFields = z
  .object({
    title: z.string().trim().min(1).max(120),
    imageUrl: image,
    linkUrl: z
      .string()
      .max(180)
      .regex(/^\/(?!\/)[A-Za-z0-9/_?&=.#%-]*$/),
    sortOrder: z.number().int().min(0).max(1000),
    isActive: z.boolean(),
    startsAt: instant.nullable(),
    endsAt: instant.nullable(),
  })
  .strict();
export const bannerInput = bannerFields
  .extend({
    isActive: bannerFields.shape.isActive.default(true),
    startsAt: bannerFields.shape.startsAt.default(null),
    endsAt: bannerFields.shape.endsAt.default(null),
  })
  .refine((x) => !x.startsAt || !x.endsAt || x.endsAt > x.startsAt);
const supplied = (input: object) => Object.keys(input).length > 0;
export const bannerPatch = bannerFields.partial().refine(supplied);
export const announcementPatch = z
  .object(content)
  .strict()
  .partial()
  .refine(supplied);
export type Target = z.infer<typeof announcementQuery>;
export type AnnouncementInput = z.infer<typeof announcementInput>;
export type BannerInput = z.infer<typeof bannerInput>;
export type BannerPatch = z.infer<typeof bannerPatch>;
export type AnnouncementPatch = z.infer<typeof announcementPatch>;
