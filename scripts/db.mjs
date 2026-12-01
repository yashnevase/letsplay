/** Wire explicit migration, reset and provider-switch commands. */
import { isLocalDatabase } from "../apps/server/prisma/local-database.cjs";
import { prepareSqliteFile } from "./sqlite-file.mjs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import {
  databaseEnvironment,
  requireDevelopment,
  root,
  schemaPath,
} from "./db-config.mjs";
import { switchProvider } from "./db-switch.mjs";
import { runPrisma } from "./prisma-cli.mjs";

const [action, ...args] = process.argv.slice(2);

function databaseCommand() {
  if (action === "switch") {
    if (args.length !== 1)
      throw new Error("Usage: npm run db:switch -- postgresql|mysql|sqlite");
    switchProvider(args[0]);
    return;
  }
  if (action === "reset") requireDevelopment("db:reset");
  const env = databaseEnvironment();
  if (action === "studio") {
    runPrisma(["studio", "--schema", schemaPath, ...args], { env });
    return;
  }
  if (args.length || !["setup", "reset"].includes(action))
    throw new Error("Unknown database command or argument.");
  migrateDatabase(env);
}

function migrateDatabase(env) {
  const seedDemo = env.NODE_ENV !== "production" && env.SEED_DEMO !== "false";
  checkDatabaseTarget(env, seedDemo);
  if (env.DATABASE_PROVIDER === "sqlite") prepareSqliteFile(env.DATABASE_URL);
  const migration =
    action === "reset"
      ? ["reset", "--force", "--skip-seed", "--skip-generate"]
      : ["deploy"];
  runPrisma(["migrate", ...migration, "--schema", schemaPath], { env });
  if (seedDemo) {
    runPrisma(["generate", "--schema", schemaPath], { env });
    const seed = spawnSync(
      process.execPath,
      ["--import", "tsx", resolve(root, "apps/server/prisma/seed.ts")],
      {
        cwd: root,
        env,
        stdio: "inherit",
      },
    );
    if (seed.error) throw seed.error;
    if (seed.status !== 0) throw new Error("Demo seed failed.");
  }
}

function checkDatabaseTarget(env, seedDemo) {
  if (action === "reset" && !["development", "test"].includes(env.NODE_ENV)) {
    throw new Error(
      "Set NODE_ENV to development or test before resetting a local database.",
    );
  }
  if ((action === "reset" || seedDemo) && !isLocalDatabase(env.DATABASE_URL)) {
    throw new Error(
      "Reset and demo seeding require a local database. For remote migrations, run db:setup with SEED_DEMO=false.",
    );
  }
}

try {
  databaseCommand();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Database command failed.",
  );
  process.exitCode = 1;
}
