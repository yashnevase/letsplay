/** Serialize publication and venue moderation before reading court availability. */
import { MAX_SCHEDULE_COURTS } from "../../../constants/schedule";
import type { DatabaseTransaction } from "../../../lib/prisma";

export function publicationVenueRepository(db: DatabaseTransaction) {
  return {
    async lockPublicationVenues(
      resources: string[],
      ownerId: string,
      venueId: string | null,
    ) {
      const venues = await db.venue.findMany({
        where: {
          id: venueId ?? undefined,
          ownerId,
          resources: { some: { id: { in: resources } } },
        },
        orderBy: { id: "asc" },
        take: MAX_SCHEDULE_COURTS + 1,
        select: { id: true },
      });
      for (const { id } of venues) {
        await db.venue.updateMany({
          where: { id, ownerId },
          data: { ratingCount: { increment: 0 } },
        });
      }
    },
  };
}
