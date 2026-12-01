/** Stable application errors and response envelopes. */
export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "SLOT_TAKEN"
  | "HOLD_EXPIRED"
  | "CAPACITY_FULL"
  | "INVALID_STATE"
  | "RATE_LIMITED"
  | "CSRF_INVALID"
  | "TOKEN_REUSED"
  | "SCHEDULE_INVALID"
  | "SCHEDULE_INFEASIBLE"
  | "LIMIT_REACHED"
  | "PAYMENT_FAILED"
  | "INTERNAL"
  | "UNAVAILABLE";

export interface ApiMeta {
  nextCursor?: string;
  hasMore?: boolean;
  total?: number;
}

export type ApiEnvelope<T> =
  | { success: true; data: T; meta?: ApiMeta }
  | {
      success: false;
      error: {
        code: ErrorCode;
        message: string;
        details?: unknown;
        requestId: string;
      };
    };
