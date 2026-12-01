/** Mirror API stdout to a bounded, local-only log while running both dev servers. */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
  appendFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const require = createRequire(import.meta.url);
const logDir = resolve("logs");
const logFile = resolve(logDir, "dev.log");
const previousLog = resolve(logDir, "dev.log.1");
const maxBytes = 5 * 1024 * 1024;
mkdirSync(logDir, { recursive: true });
let bytes = existsSync(logFile) ? statSync(logFile).size : 0;

function writeLog(chunk) {
  if (bytes + chunk.length > maxBytes && bytes > 0) {
    rmSync(previousLog, { force: true });
    renameSync(logFile, previousLog);
    bytes = 0;
  }
  appendFileSync(logFile, chunk);
  bytes += chunk.length;
}

const api = spawn(
  process.execPath,
  [require.resolve("tsx/cli"), "watch", "apps/server/src/server.ts"],
  { stdio: ["inherit", "pipe", "pipe"] },
);
const web = spawn(
  process.execPath,
  [resolve("node_modules/vite/bin/vite.js")],
  {
    cwd: "apps/web",
    stdio: "inherit",
  },
);
api.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  writeLog(chunk);
});
api.stderr.on("data", (chunk) => {
  process.stderr.write(chunk);
  writeLog(chunk);
});

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  api.kill();
  web.kill();
}
for (const child of [api, web]) {
  child.on("exit", (code) => stop(code ?? 1));
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
