/** Invoke Prisma directly so Windows and Linux use the same command path. */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { root } from "./db-config.mjs";

const require = createRequire(import.meta.url);

export function runPrisma(args, { env = process.env, capture = false } = {}) {
  const result = spawnSync(
    process.execPath,
    [require.resolve("prisma/build/index.js"), ...args],
    {
      cwd: root,
      env,
      encoding: "utf8",
      stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Prisma ${args.slice(0, 2).join(" ")} failed.`);
  return result.stdout;
}
