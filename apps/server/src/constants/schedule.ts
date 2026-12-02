/** Publication uses the same booking status and unit locks as player occupancy. */
export const MATCH_STATUS = {
  scheduled: "scheduled",
  live: "live",
  completed: "completed",
  cancelled: "cancelled",
} as const;
export const TOURNAMENT_MATCH = "tournament_match";
export const REGISTRATION_OPEN = "registration_open";
export const SCHEDULE_REQUEST_LIMIT = 10;
export const SCHEDULE_BODY_LIMIT = "1mb";
export const MAX_SCHEDULE_DAYS = 90;
export const MAX_SCHEDULE_COURTS = 64;
export const MAX_SCHEDULE_OCCUPANCY = 100_000;
export const MAX_DRAFT_MATCHES = 2_016;
