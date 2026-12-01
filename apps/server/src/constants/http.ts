/** Keep HTTP policies consistent across middleware and routes. */
export const REQUEST_ID_HEADER = "X-Request-Id";
export const API_PREFIX = "/api/v1";
export const BODY_LIMIT = "100kb";
export const CLIENT_ERROR_BODY_LIMIT = "4kb";
export const RATE_WINDOW_MS = 60_000;
export const PUBLIC_READ_LIMIT = 120;
export const CLIENT_ERROR_LIMIT = 10;
export const SHUTDOWN_TIMEOUT_MS = 10_000;
