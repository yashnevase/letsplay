/** Allow profile edits on an explicit, narrowly typed field list. */
import { env } from "../../config/env";
import { z } from "zod";
export const profileUpdate = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    cityId: z.string().ulid().nullable().optional(),
    bio: z.string().max(180).nullable().optional(),
    avatarUrl: z
      .string()
      .max(191)
      .pipe(z.url({ protocol: /^https$/ }))
      .pipe(
        z
          .string()
          .refine(
            (url) => env.IMAGE_ORIGINS.includes(new URL(url).origin),
            "Image host not allowed",
          ),
      )
      .nullable()
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide a profile field");
