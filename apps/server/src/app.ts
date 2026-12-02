/** Compose the HTTP app independently of the listener for integration tests. */
import { resolve } from "node:path";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env, trustedOrigins } from "./config/env";
import { seoRoutes, spaPage } from "./seo/routes";
import { configuredPaymentProvider } from "./lib/payments/configured";
import type { PaymentProvider } from "./lib/payments/provider";
import { paymentRoutes } from "./modules/payments/routes";
import { scheduleRoutes } from "./modules/schedules/routes";
import { apiRoutes } from "./modules";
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
export function createApp(
  probes = healthRoutes(),
  provider: PaymentProvider | null = configuredPaymentProvider,
) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(
    requestId,
    requestLog,
    helmet({
      strictTransportSecurity: env.NODE_ENV === "production",
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", ...env.IMAGE_ORIGINS],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: env.NODE_ENV === "production" ? [] : null,
        },
      },
    }),
  );
  app.use((_req, res, next) => {
    res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use(
    cors({
      origin: (origin, done) =>
        done(null, origin !== undefined && trustedOrigins.has(origin)),
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "Idempotency-Key"],
      exposedHeaders: ["X-Request-Id"],
    }),
  );
  app.use(cookieParser());
  app.use(probes);
  app.use(
    API_PREFIX,
    clientErrorRoutes,
    makeRateLimit(PUBLIC_READ_LIMIT),
    paymentRoutes(provider),
    scheduleRoutes(),
    express.json({ limit: BODY_LIMIT }),
    apiRoutes(),
    notFound,
  );
  app.use("/api", notFound);
  const seoReads = makeRateLimit(PUBLIC_READ_LIMIT);
  app.use(["/robots.txt", "/sitemap.xml", "/sitemaps"], seoReads);
  app.use(seoRoutes);
  app.get("/index.html", (_req, res) => res.redirect(301, "/"));
  app.use(express.static(publicDir, { index: false }));
  app.get("/{*path}", seoReads, spaPage(publicDir));
  app.use(notFound, errorHandler);
  return app;
}
