/** Carry an intentional failure across the service and HTTP boundary. */
import type { ErrorCode } from "@letsplay/shared";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}
