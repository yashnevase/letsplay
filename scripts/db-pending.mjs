/** Mark schema-management commands as deliberate stubs for the database phase. */
console.error(
  "Database setup, reset, and switching become available with the baseline migration.",
);
process.exitCode = 1;
