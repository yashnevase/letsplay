/** Guests browse games and profiles, while writes require a verified session and CSRF. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { validate } from "../../middleware/validate";
import * as c from "./controller";
import * as s from "./schema";
export const communityRoutes = Router();
const guard = [authenticate, csrfProtect, makeRateLimit(10, { user: true })];
communityRoutes.get("/lfg", validate(s.listInput, "query"), c.list);
communityRoutes.get(
  "/players/:username",
  validate(s.username, "params"),
  validate(s.empty, "query"),
  c.player,
);
communityRoutes.post("/lfg", ...guard, validate(s.postInput), c.create);
communityRoutes.post(
  "/lfg/:id/request",
  ...guard,
  validate(s.params, "params"),
  validate(s.empty),
  c.request,
);
communityRoutes.post(
  "/lfg/:id/requests/:userId/decision",
  ...guard,
  validate(s.decisionParams, "params"),
  validate(s.decision),
  c.decide,
);
communityRoutes.get(
  "/lfg/:id/requests",
  authenticate,
  validate(s.params, "params"),
  validate(s.page, "query"),
  c.requests,
);
communityRoutes.post(
  "/lfg/:id/close",
  ...guard,
  validate(s.params, "params"),
  validate(s.empty),
  c.close,
);
