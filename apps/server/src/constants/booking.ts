/** Central policies for reservation duration, conflict hints and bounded background work. */
export const DEFAULT_HOLD_MINUTES = 5;
export const DEFAULT_CANCEL_CUTOFF_HOURS = 4;
export const HOLD_REQUESTS_PER_MINUTE = 10;
export const HOLD_SWEEP_INTERVAL_MS = 30_000;
export const HOLD_SWEEP_BATCH = 100;
export const MAX_SLOT_ALTERNATIVES = 3;
export const HOLD_RETRY_DELAYS_MS = [10, 30, 90] as const;
export const INT_MAX = 2_147_483_647;

export const BOOKING_STATUS = {
  held: "held",
  confirmed: "confirmed",
  expired: "expired",
  cancelled: "cancelled",
} as const;

export const PLAYER_BOOKING = "player";
export const HOST_BLOCK = "blocked_by_host";
