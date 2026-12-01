/** Redeem account-email links without transmitting the fragment in browser requests. */
import { useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { apiGet, apiPost } from "../lib/api";

function fragmentToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token");
}

export function Component() {
  const reset = useLocation().pathname === "/reset-password";
  const [token] = useState(fragmentToken);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "pending" | "error" | "done">(
    "idle",
  );
  const heading = reset ? "Reset your password" : "Verify your email";

  useEffect(() => {
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname,
    );
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || status === "pending") return;
    setStatus("pending");
    try {
      const { csrfToken } = await apiGet<{ csrfToken: string }>(
        "/api/v1/auth/csrf",
      );
      await apiPost(
        reset ? "/api/v1/auth/reset-password" : "/api/v1/auth/verify-email",
        { token, password },
        csrfToken,
      );
      setPassword("");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-semibold">{heading}</h1>
      {!token ? (
        <p className="mt-4">Open the link from your email.</p>
      ) : status === "done" ? (
        <p role="status" className="mt-4">
          {reset ? "Password updated." : "Email verified."}
        </p>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <label className="block">
            New password
            <input
              className="mt-2 block min-h-11 w-full rounded border p-2"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {status === "error" && (
            <p role="alert">
              This link could not be used. Check your latest email or try again.
            </p>
          )}
          <button
            type="submit"
            className="min-h-11 underline"
            disabled={status === "pending"}
          >
            {status === "pending" ? "Working..." : heading}
          </button>
        </form>
      )}
    </main>
  );
}
