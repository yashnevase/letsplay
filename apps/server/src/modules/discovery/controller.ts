/** Use Express entity tags with caching only on successful public responses. */
import type { RequestHandler, Response } from "express";
import { CATALOG_MAX_AGE } from "../../constants/discovery";
import { sendSuccess } from "../../lib/response";
import type { z } from "zod";
import type { pageQuery, resourcePath, venuePath, VenueQuery } from "./schema";
import {
  findResource,
  findVenue,
  listReference,
  listVenues,
  requirePublic,
} from "./service";

function catalogCache(res: Response) {
  res.set(
    "Cache-Control",
    `public, max-age=${CATALOG_MAX_AGE}, stale-while-revalidate=${CATALOG_MAX_AGE}`,
  );
}

export function reference(kind: "cities" | "sports"): RequestHandler {
  return async (_req, res) => {
    const { data, meta } = await listReference(
      kind,
      res.locals.input as z.infer<typeof pageQuery>,
    );
    catalogCache(res);
    sendSuccess(res, data, meta);
  };
}

export const venues: RequestHandler = async (_req, res) => {
  const { data, meta } = await listVenues(res.locals.input as VenueQuery);
  catalogCache(res);
  sendSuccess(res, data, meta);
};

export const venue: RequestHandler = async (_req, res) => {
  const { citySlug, venueSlug } = res.locals.params as z.infer<
    typeof venuePath
  >;
  const data = requirePublic(await findVenue(citySlug, venueSlug));
  catalogCache(res);
  sendSuccess(res, data);
};

export const resource: RequestHandler = async (_req, res) => {
  const { citySlug, venueSlug, resourceSlug } = res.locals.params as z.infer<
    typeof resourcePath
  >;
  const data = requirePublic(
    await findResource(citySlug, venueSlug, resourceSlug),
  );
  catalogCache(res);
  sendSuccess(res, data);
};
