/** Coordinate same-origin CSRF and a single shared silent refresh across concurrent requests. */
import type { ApiEnvelope, ErrorCode } from "@letsplay/shared";
import { reportError } from "./report-error";
type Success<T> = Extract<ApiEnvelope<T>, { success: true }>;
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly requestId?: string,
    public readonly code?: ErrorCode,
    message = "Request failed",
    public readonly details?: unknown,
  ) {
    super(message);
  }
}
async function send<T>(path: string, init: RequestInit): Promise<Success<T>> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: "same-origin" });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    reportError("api", error);
    throw new ApiError(
      0,
      undefined,
      undefined,
      "Network unavailable. Try again.",
    );
  }
  const id = response.headers.get("X-Request-Id") ?? undefined;
  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;
  if (!payload || !response.ok || !payload.success)
    throw responseError(payload, response.status, id);
  return payload;
}
function responseError<T>(
  payload: ApiEnvelope<T> | null,
  status: number,
  id?: string,
) {
  const error = payload?.success === false ? payload.error : undefined;
  return new ApiError(status, id, error?.code, error?.message, error?.details);
}
export async function csrfToken() {
  const cookie = document.cookie
    .split("; ")
    .find((value) => value.startsWith("lp_csrf="));
  if (cookie) return decodeURIComponent(cookie.slice("lp_csrf=".length));
  return (await send<{ csrfToken: string }>("/api/v1/auth/csrf", {})).data
    .csrfToken;
}
let refreshing: Promise<boolean> | undefined;
const marker = "letsplay:refresh-generation";
let generation = "";
function currentGeneration() {
  try {
    return localStorage.getItem(marker) ?? generation;
  } catch {
    return generation;
  }
}
function refresh(snapshot: string) {
  async function renew() {
    if (currentGeneration() !== snapshot) return true;
    try {
      await send("/api/v1/auth/refresh", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": await csrfToken(),
        },
        body: "{}",
      });
      generation = crypto.randomUUID();
      try {
        localStorage.setItem(marker, generation);
      } catch {
        /* The tab-local marker still coordinates this window. */
      }
      return true;
    } catch {
      return false;
    }
  }
  const locks = navigator.locks;
  refreshing ??= (async () =>
    locks
      ? await locks.request("letsplay:refresh", renew)
      : await renew())().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}
function shouldRefresh(path: string, error: unknown, signal?: AbortSignal) {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    !signal?.aborted &&
    (!path.startsWith("/api/v1/auth/") || path === "/api/v1/auth/logout")
  );
}
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
  token?: string,
  key?: string,
) {
  if (!path.startsWith("/api/v1/"))
    throw new ApiError(400, undefined, undefined, "Invalid API path");
  const snapshot = currentGeneration();
  const invoke = async (csrf?: string) =>
    send<T>(path, {
      signal,
      method,
      headers: {
        Accept: "application/json",
        ...(method === "GET"
          ? {}
          : {
              "Content-Type": "application/json",
              "X-CSRF-Token": csrf ?? (await csrfToken()),
            }),
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    });
  try {
    return await invoke(token);
  } catch (error) {
    if (!shouldRefresh(path, error, signal)) throw error;
    if (!(await refresh(snapshot))) throw error;
    return invoke();
  }
}
export async function apiGetPage<T>(path: string, signal?: AbortSignal) {
  return request<T>(path, "GET", undefined, signal);
}
export async function apiGet<T>(path: string, signal?: AbortSignal) {
  return (await apiGetPage<T>(path, signal)).data;
}
export async function apiPost<T = void>(
  path: string,
  body: unknown,
  token?: string,
  key?: string,
) {
  return (await request<T>(path, "POST", body, undefined, token, key)).data;
}
export async function apiWrite<T = void>(
  path: string,
  method: "PATCH" | "DELETE",
  body?: unknown,
) {
  return (await request<T>(path, method, body)).data;
}
