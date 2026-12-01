/** Expose public probes for hosts and CI. */
import { Router } from "express";
import { validate } from "../../middleware/validate";
import { createHealthController } from "./controller";
import { healthQuery } from "./schema";

/** Build probe routes with one validation rule for both endpoints. */
export function healthRoutes(controller = createHealthController()) {
  const router = Router();
  router.get("/healthz", validate(healthQuery, "query"), controller.health);
  router.get("/readyz", validate(healthQuery, "query"), controller.ready);
  return router;
}
