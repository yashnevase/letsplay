/** Compose the HTTP app independently of the listener for integration tests. */
import { resolve } from "node:path";
import express from "express";
import helmet from "helmet";
import { API_PREFIX, BODY_LIMIT, PUBLIC_READ_LIMIT } from "./constants/http";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import { makeRateLimit } from "./middleware/rateLimit";
import { requestId } from "./middleware/requestId";
import { requestLog } from "./middleware/request-log";
import { clientErrorRoutes } from "./modules/client-errors/routes";
import { healthRoutes } from "./modules/health/routes";

const publicDir = resolve(__dirname, "../public");

/** Create an independently testable Express application. */
export function createApp(probes = healthRoutes()) {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestId, requestLog, helmet());
  app.use(probes);
  app.use(
    API_PREFIX,
    clientErrorRoutes,
    makeRateLimit(PUBLIC_READ_LIMIT),
    express.json({ limit: BODY_LIMIT }),
    notFound,
  );
  app.use("/api", notFound);
  app.use(express.static(publicDir));
  app.get("/{*path}", (req, res, next) => {
    if (!req.accepts("html") || /\.[^/]+$/.test(req.path)) return next();
    res.sendFile("index.html", { root: publicDir }, (error) => {
      if (!error) return;
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return next();
      next(error);
    });
  });
  app.use(notFound, errorHandler);
  return app;
}
