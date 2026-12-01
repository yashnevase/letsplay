/** Use a local probe URL for policy tests when CI has not supplied a real database. */
process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/letsplay";
process.env.LOG_LEVEL = "silent";
