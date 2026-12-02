/** Pair each hard constraint failure with a human-readable reason and any affected matches. */
import type { Violation } from "./types";

export function hard(
  code: string,
  message: string,
  ...matchIds: string[]
): Violation {
  return {
    severity: "hard",
    code,
    message,
    ...(matchIds.length ? { matchIds } : {}),
  };
}
