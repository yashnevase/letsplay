/** Keep cookie names and session boundaries consistent across the account API. */
export const AUTH_PATH = "/api/v1/auth";
export const COOKIE = {
  access: "lp_at",
  refresh: "lp_rt",
  csrf: "lp_csrf",
} as const;
export const CSRF_HEADER = "X-CSRF-Token";
export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
export const AUTH_LIMIT = 5;
export const RESET_TTL_MS = 30 * MINUTE;
export const DEFAULT_ORGANIZER_LIMITS = {
  maxVenuesCount: 2,
  maxActiveTournamentsCount: 3,
  maxTeamsPerTournamentCount: 64,
};
