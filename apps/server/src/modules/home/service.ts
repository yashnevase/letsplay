/** Cache the fixed discovery snapshot while keeping occupancy writes independent. */
import { createCache } from "../../lib/cache";
import { unitOfWork } from "../../lib/prisma";
import {
  LOCAL_DAY_MS,
  localDateAt,
  localMidnight,
  slotMinutesInDay,
  slotPrice,
} from "../../lib/slot-grid";
import { MINUTE_MS } from "../../constants/discovery";
import { homeRepository } from "./repository";
const readHome = unitOfWork(homeRepository);
type Inventory = Awaited<
  ReturnType<ReturnType<typeof homeRepository>["inventory"]>
>;
const eveningMinute = 18 * 60;
const railLimit = 8;
const homeTtl = 30_000;
function tonight(
  now: Date,
  midnight: number,
  { resources, occupied }: Inventory,
) {
  const end = midnight + LOCAL_DAY_MS;
  const taken = new Set(
    occupied.map((row) => row.resourceId + ":" + row.slotStart.getTime()),
  );
  return resources
    .flatMap((row) => {
      const schedule = {
        slotMinutes: row.slotMinutes,
        opensAt: row.opensAtMinutes,
        closesAt: row.closesAtMinutes,
        price: row.basePricePaise,
        peakStart: row.peakStartsAtMinutes,
        peakEnd: row.peakEndsAtMinutes,
        peakPrice: row.peakPricePaise,
      };
      const minute = slotMinutesInDay(schedule).find((minute) => {
        const start = midnight + minute * MINUTE_MS;
        return (
          minute >= eveningMinute &&
          start > now.getTime() &&
          start + row.slotMinutes * MINUTE_MS <= end &&
          !taken.has(row.id + ":" + start)
        );
      });
      return minute === undefined
        ? []
        : [
            {
              resourceId: row.id,
              name: row.name,
              slug: row.slug,
              venue: row.venue,
              startsAt: new Date(midnight + minute * MINUTE_MS),
              pricePaise: slotPrice(schedule, minute),
            },
          ];
    })
    .slice(0, railLimit);
}
async function load() {
  const now = new Date();
  const midnight = localMidnight(localDateAt(now.getTime()));
  // These bounded reads share one connection so a cold rail cannot fill the pool.
  const [rails, inventory] = await readHome(
    async (repo) =>
      [
        await repo.rails(now),
        await repo.inventory(
          new Date(midnight + eveningMinute * MINUTE_MS),
          new Date(midnight + LOCAL_DAY_MS),
          now,
        ),
      ] as const,
  );
  return { ...rails, tonight: tonight(now, midnight, inventory) };
}
const cache = createCache<Awaited<ReturnType<typeof load>>>(2);
let version = 0;
export function invalidateHome() {
  cache.del(String(version));
  version++;
}
export async function home() {
  const rails = await cache.wrap(String(version), homeTtl, load);
  const now = new Date();
  return {
    ...rails,
    banners: rails.banners.filter((row) => !row.endsAt || row.endsAt > now),
    pinnedAnnouncements: rails.pinnedAnnouncements.filter(
      (row) => !row.endsAt || row.endsAt > now,
    ),
    openGames: rails.openGames.filter((row) => row.startsAt > now),
    tonight: rails.tonight.filter((row) => row.startsAt > now),
  };
}
