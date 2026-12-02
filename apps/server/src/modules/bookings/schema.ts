/** Only the requested interval and a scoped idempotency key come from the client. */
import { z } from "zod";

const instant = z.iso
  .datetime({ offset: true })
  .pipe(z.string().refine((value) => Number.isFinite(Date.parse(value))))
  .transform((value) => new Date(value));

export const holdInput = z
  .object({
    resourceId: z.string().ulid(),
    startsAt: instant,
    endsAt: instant,
  })
  .strict();
export type HoldInput = z.infer<typeof holdInput>;
export const blockInput = holdInput.omit({ resourceId: true });
export const idempotencyKey = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/);
export const bookingId = z.object({ id: z.string().ulid() }).strict();
export const empty = z.object({}).strict();
