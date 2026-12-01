# ADR 0010 — Foundation dependencies

- Status accepted
- Date 2026-12-01

Use the libraries specified in AGENTS.md for the web, API, database, and test stack. Use Helmet and express-rate-limit for baseline HTTP controls, pino and ulid for structured logs and portable identifiers, Vite's React plugin with PostCSS and Autoprefixer for web builds, and TypeScript ESLint for import enforcement. Use tsx for local TypeScript watch mode, Prettier for formatting, and Knip for unused-code checks. Development orchestration uses Node's built-in APIs.
