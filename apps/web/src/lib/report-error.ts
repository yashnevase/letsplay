/** Strip browser diagnostics down to known categories and bundle locations. */
const errorNames = [
  "Error",
  "TypeError",
  "ReferenceError",
  "SyntaxError",
  "RangeError",
];
const assetFrame = /\/assets\/([\w.-]{1,80}\.js:\d{1,8}:\d{1,8})(?=[)\s]|$)/;

function getBrowser() {
  const agent = navigator.userAgent;
  if (/Chrome|Chromium/.test(agent)) return "chromium";
  if (/Firefox/.test(agent)) return "firefox";
  return /Safari/.test(agent) ? "safari" : "other";
}

/** Send bounded diagnostics without retaining raw exception messages or URLs. */
export function reportError(
  kind: "render" | "uncaught" | "api",
  value: unknown,
  requestId?: string,
) {
  const error = value instanceof Error ? value : undefined;
  const name = error && errorNames.includes(error.name) ? error.name : "Error";
  const stack = (error?.stack ?? "")
    .split("\n")
    .flatMap((line) => {
      if (!/^\s*at |@https?:\/\//.test(line)) return [];
      const frame = assetFrame.exec(line)?.[1];
      return frame ? [frame] : [];
    })
    .slice(0, 5);
  const path = window.location.pathname;
  const route =
    path === "/" ? "home" : /^\/admin(?:\/|$)/.test(path) ? "admin" : "other";
  void fetch("/api/v1/client-errors", {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      name,
      stack,
      route,
      browser: getBrowser(),
      requestId,
    }),
    keepalive: true,
  }).catch(() => {});
}
