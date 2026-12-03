/** Resolve public catalog records and keep keysets bound to their listing. */
import { SITEMAP_PAGE_SIZE } from "../../constants/discovery";
import { AppError } from "../../lib/app-error";
import { pageScope, paginate, readCursor } from "./pagination";
import { discoveryRepository } from "./repository";
import { pageSize, type VenueQuery } from "./schema";

const repo = discoveryRepository();

export async function listReference(
  kind: "cities" | "sports",
  query: { cursor?: string; limit?: number },
) {
  const scope = pageScope([kind]);
  const limit = pageSize(query.limit);
  const rows = await repo[kind](limit + 1, readCursor(query.cursor, scope));
  return paginate<(typeof rows)[number]>(rows, limit, scope);
}

export async function listVenues(query: VenueQuery) {
  const limit = pageSize(query.limit);
  const scope = pageScope([
    "venues",
    query.city,
    query.sport,
    query.q,
    query.sort,
  ]);
  const rows = await repo.venues(
    query,
    limit + 1,
    readCursor(query.cursor, scope, query.sort === "rating"),
  );
  const page = paginate(rows, limit, scope);
  return {
    ...page,
    data: page.data.map(({ _count, ...venue }) => ({
      ...venue,
      resourceCount: _count.resources,
    })),
  };
}

export const findVenue = repo.venue;
export const findResource = repo.resource;
export const findVenueHead = repo.venueHead;
export const findResourceHead = repo.resourceHead;
export const findLanding = repo.landing;

export function requirePublic<T>(record: T | null) {
  if (!record) throw new AppError("NOT_FOUND", 404, "Not found");
  return record;
}

export async function sitemapPages() {
  const [venues, resources] = await repo.sitemapCounts();
  return {
    venues: Math.ceil(venues / SITEMAP_PAGE_SIZE),
    resources: Math.ceil(resources / SITEMAP_PAGE_SIZE),
  };
}

export async function sitemapEntries(
  section: "venues" | "resources",
  page: number,
) {
  const skip = (page - 1) * SITEMAP_PAGE_SIZE;
  if (section === "venues") {
    const entries = await repo.sitemapVenues(skip, SITEMAP_PAGE_SIZE);
    return entries.map((venue) => `/venues/${venue.city.slug}/${venue.slug}`);
  }
  const entries = await repo.sitemapResources(skip, SITEMAP_PAGE_SIZE);
  return entries.map(
    ({ slug, venue }) => `/venues/${venue.city.slug}/${venue.slug}/${slug}`,
  );
}
