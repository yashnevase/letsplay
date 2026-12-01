/** These read-only routes deliberately admit guests. */
import { Router } from "express";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import * as schema from "./schema";

export const discoveryRoutes = Router();
discoveryRoutes.get(
  "/cities",
  validate(schema.pageQuery, "query"),
  controller.reference("cities"),
);
discoveryRoutes.get(
  "/sports",
  validate(schema.pageQuery, "query"),
  controller.reference("sports"),
);
discoveryRoutes.get(
  "/venues",
  validate(schema.venueQuery, "query"),
  controller.venues,
);
discoveryRoutes.get(
  "/venues/:citySlug/:venueSlug",
  validate(schema.venuePath, "params"),
  validate(schema.empty, "query"),
  controller.venue,
);
discoveryRoutes.get(
  "/venues/:citySlug/:venueSlug/:resourceSlug",
  validate(schema.resourcePath, "params"),
  validate(schema.empty, "query"),
  controller.resource,
);
