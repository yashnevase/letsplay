/** Bound public account inputs before expensive cryptography or database access. */
import { z } from "zod";
const common = new Set([
  "password123",
  "password1234",
  "1234567890",
  "qwerty12345",
  "letmein123",
  "iloveyou123",
]);
export const email = z.string().trim().toLowerCase().pipe(z.email().max(191));
export const password = z
  .string()
  .min(10)
  .max(128)
  .refine(
    (value) => !common.has(value.toLowerCase()),
    "Choose a less common password",
  );
const presentedPassword = z.string().min(1).max(128);
const token = z.string().regex(/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/);
export const signup = z
  .object({ email, name: z.string().trim().min(1).max(100), password })
  .strict();
export const login = z.object({ email, password: presentedPassword }).strict();
export const forgot = z.object({ email }).strict();
export const verify = z.object({ token, password }).strict();
export const reset = z.object({ token, password }).strict();
export const change = z
  .object({ currentPassword: presentedPassword, newPassword: password })
  .strict();
export const empty = z.object({}).strict();
