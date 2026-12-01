/** Use a local probe URL for policy tests when CI has not supplied a real database. */
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) loadEnvFile(".env");
process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/letsplay";
process.env.LOG_LEVEL = "silent";
