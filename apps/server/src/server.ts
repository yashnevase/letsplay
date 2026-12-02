/** Own the socket and close database connections after in-flight requests drain. */
import { startPaymentRefunds } from "./jobs/payment-refunds";
import { startHoldSweeper } from "./jobs/hold-sweeper";
import { startRegistrationSweeper } from "./jobs/registration-sweeper";
import { startEmailOutbox } from "./jobs/email-outbox";
import { createServer } from "node:http";
import { createApp } from "./app";
import { env } from "./config/env";
import { SHUTDOWN_TIMEOUT_MS } from "./constants/http";
import { errorFrames, logger } from "./lib/logger";
import { prisma } from "./lib/prisma";

const server = createServer(createApp());
const stopEmailOutbox = startEmailOutbox();
const stopHoldSweeper = startHoldSweeper();
const stopRegistrationSweeper = startRegistrationSweeper();
const stopPaymentRefunds = startPaymentRefunds();
server.on("listening", () =>
  logger.info({ port: env.PORT }, "server listening"),
);
server.on("error", (error: NodeJS.ErrnoException) => {
  logger.fatal(
    { code: error.code, stack: errorFrames(error) },
    "server listener failed",
  );
  process.exitCode = 1;
});
server.listen(env.PORT, env.HOST);

let stopping = false;
function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, "shutting down");
  const timeout = setTimeout(
    () => process.exit(1),
    SHUTDOWN_TIMEOUT_MS,
  ).unref();
  server.close(async (error) => {
    try {
      await Promise.all([
        stopEmailOutbox(),
        stopHoldSweeper(),
        stopRegistrationSweeper(),
        stopPaymentRefunds(),
      ]);
      await prisma.$disconnect();
      if (error) process.exitCode = 1;
    } catch (cause) {
      logger.error({ stack: errorFrames(cause) }, "database disconnect failed");
      process.exitCode = 1;
    } finally {
      clearTimeout(timeout);
    }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
