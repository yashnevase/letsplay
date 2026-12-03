/** Read booking receipts without returning payment or account secrets. */
import { prisma } from "../../../lib/prisma";
import { PLAYER_BOOKING } from "../../../constants/booking";
const receipt = {
  id: true,
  code: true,
  status: true,
  startsAt: true,
  endsAt: true,
  holdExpiresAt: true,
  amountPaise: true,
  resource: {
    select: {
      name: true,
      slug: true,
      venue: {
        select: {
          name: true,
          address: true,
          slug: true,
          city: { select: { slug: true } },
        },
      },
    },
  },
} as const;
const owner = (userId: string) => ({ userId, kind: PLAYER_BOOKING });
export const bookingReads = {
  managed: (ownerId: string | undefined, limit: number, cursor?: string) =>
    prisma.booking.findMany({
      where: {
        id: { lt: cursor },
        resource: { venue: { ownerId, deletedAt: null } },
      },
      select: receipt,
      orderBy: { id: "desc" },
      take: limit + 1,
    }),
  list: (userId: string, limit: number, cursor?: string) =>
    prisma.booking.findMany({
      where: { ...owner(userId), id: { lt: cursor } },
      select: receipt,
      orderBy: { id: "desc" },
      take: limit + 1,
    }),
  ticket: (userId: string, code: string) =>
    prisma.booking.findFirst({
      where: { ...owner(userId), code },
      select: receipt,
    }),
  hold: (userId: string, id: string) =>
    prisma.booking.findFirst({
      where: { ...owner(userId), id },
      select: receipt,
    }),
};
