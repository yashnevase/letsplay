# apps/server — rules for this folder
Read `docs/10-ARCHITECTURE-STANDARDS.md` §2–§7 before editing.
- Layout: `src/{config,constants,lib,middleware,modules/<feature>,jobs,seo}`; each module = `routes.ts · controller.ts · service.ts · repository.ts · schema.ts` (+ `*.test.ts`).
- Within server runtime code, `src/lib/prisma.ts` may import Prisma to initialize the client. Repositories may import Prisma for persistence. Services define transaction scope through `unitOfWork()` and receive transaction-bound repositories. Prisma types stay inside the persistence layer. Prisma CLI and seed scripts are outside the runtime lint boundary. Services receive repositories by constructor/param so they are unit-testable.
- Every handler returns through `sendSuccess()` / throws `AppError`. Never `res.json()` ad hoc.
- Env is read only in `src/config/env.ts` (Zod-validated, fails fast). No `process.env` elsewhere.
- Every API route declares an access policy and validates applicable inputs. Public routes admit guests. Protected routes require authentication and the relevant permission or ownership check. Unsafe browser requests require CSRF and Origin checks. Payment webhooks require signature verification in place of browser-session checks. Test malformed input and each access outcome applicable to the route, including guest success for public routes and 401, 403, or other-owner 404 for protected routes.
- Never hold a transaction across a network call.
