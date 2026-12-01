/** Generate the client for the active schema; db:switch changes the engine. */
import { schemaPath } from "./db-config.mjs";
import { runPrisma } from "./prisma-cli.mjs";

runPrisma(["generate", "--schema", schemaPath]);
