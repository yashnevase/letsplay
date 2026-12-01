/** Rate-limit auth before servicing credential or email operations. */
import { Router } from "express";
import { AUTH_LIMIT } from "../../constants/auth";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { makeRateLimit } from "../../middleware/rateLimit";
import { validate } from "../../middleware/validate";
import * as controller from "./controller";
import * as schema from "./schema";

export function authRoutes() {
  const router = Router();
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  const ipLimit = makeRateLimit(30);
  const emailLimit = makeRateLimit(AUTH_LIMIT, { email: true });
  router.get("/csrf", validate(schema.empty, "query"), controller.csrf);
  router.post(
    "/signup",
    ipLimit,
    validate(schema.signup),
    csrfProtect,
    emailLimit,
    controller.signup,
  );
  router.post(
    "/login",
    ipLimit,
    validate(schema.login),
    csrfProtect,
    emailLimit,
    controller.login,
  );
  router.post(
    "/forgot-password",
    ipLimit,
    validate(schema.forgot),
    csrfProtect,
    emailLimit,
    controller.forgot,
  );
  router.post(
    "/refresh",
    ipLimit,
    validate(schema.empty),
    csrfProtect,
    controller.refresh,
  );
  router.post(
    "/logout",
    validate(schema.empty),
    authenticate,
    csrfProtect,
    controller.logout,
  );
  router.post(
    "/verify-email",
    ipLimit,
    validate(schema.verify),
    csrfProtect,
    controller.verify,
  );
  router.post(
    "/reset-password",
    ipLimit,
    validate(schema.reset),
    csrfProtect,
    controller.reset,
  );
  return router;
}
