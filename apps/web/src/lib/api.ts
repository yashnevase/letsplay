/** Centralize API envelopes and prevent recursive reporting on telemetry failures. */
import type { ApiEnvelope } from "@letsplay/shared";
import { reportError } from "./report-error";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly requestId?: string,
  ) {
    super("Request failed");
  }
}

/** Fetch a same-origin JSON resource through the shared envelope. */
export async function apiGet<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  let requestId: string | undefined;
  try {
    const response = await fetch(path, {
      signal,
      headers: { Accept: "application/json" },
    });
    requestId = response.headers.get("X-Request-Id") ?? undefined;
    const result = (await response.json()) as ApiEnvelope<T>;
    if (!response.ok || !result.success)
      throw new ApiError(response.status, requestId);
    return result.data;
  } catch (error) {
    if (signal?.aborted) throw error;
    reportError("api", error, requestId);
    throw new ApiError(error instanceof ApiError ? error.status : 0, requestId);
  }
}

// Account-link POSTs use the same-origin cookie and a bootstrap CSRF header.
export async function apiPost(
  path: string,
  body: unknown,
  csrfToken: string,
): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
  });
  const result = (await response.json()) as ApiEnvelope<unknown>;
  if (!response.ok || !result.success)
    throw new ApiError(
      response.status,
      response.headers.get("X-Request-Id") ?? undefined,
    );
}
