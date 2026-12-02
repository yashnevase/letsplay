/** Validate staff user and venue changes independently of stored state. */
import { z } from "zod";
export const userUpdate = z
  .object({
    role: z.enum(["user", "organizer", "admin"]).optional(),
    isDisabled: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);
export const venueUpdate = z
  .object({ status: z.enum(["approved", "suspended"]) })
  .strict();
export type UserUpdate = z.infer<typeof userUpdate>;
