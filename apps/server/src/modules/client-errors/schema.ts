/** Accept structured browser diagnostics without arbitrary messages or URLs. */
import { z } from "zod";

export const clientErrorSchema = z
  .object({
    kind: z.enum(["render", "uncaught", "api"]),
    name: z.enum([
      "Error",
      "TypeError",
      "ReferenceError",
      "SyntaxError",
      "RangeError",
    ]),
    stack: z
      .array(
        z.string().regex(/^[\w.-]{1,80}\.(?:js|mjs|tsx|ts):\d{1,8}:\d{1,8}$/),
      )
      .max(5),
    route: z.enum(["home", "admin", "other"]),
    requestId: z
      .string()
      .regex(/^[0-9A-HJKMNP-TV-Z]{26}$/)
      .optional(),
    browser: z.enum(["chromium", "firefox", "safari", "other"]),
  })
  .strict();
