/** Cache the fixed discovery snapshot while keeping occupancy writes independent. */
import { createCache } from "../../lib/cache";
import {
  LOCAL_DAY_MS,
  localDateAt,
  localMidnight,
  slotMinutesInDay,
  slotPrice,
} from "../../lib/slot-grid";
import { MINUTE_MS } from "../../constants/discovery";
import { eveningInventory, homeRails } from "./repository";
const eveningMinute = 18 * 60;
const railLimit = 8;
const homeTtl = 30_000;
async function tonight(now: Date) {
  const midnight = localMidnight(localDateAt(now.getTime()));
  const evening = midnight + eveningMinute * MINUTE_MS;
  const end = midnight + LOCAL_DAY_MS;
  const { resources, occupied } = await eveningInventory(
    new Date(evening),
    new Date(end),
    now,
  );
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
  const [rails, slots] = await Promise.all([homeRails(now), tonight(now)]);
  return { ...rails, tonight: slots };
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
