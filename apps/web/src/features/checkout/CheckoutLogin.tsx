/** Let a guest sign in without losing the selected court and time. */
import { useState } from "react";
import { apiGet, apiPost } from "../../lib/api";

export function CheckoutLogin({
  pending,
  signIn,
  title,
}: {
  pending: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  title?: string;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function signup() {
    setBusy(true);
    setNotice("");
    try {
      const { csrfToken } = await apiGet<{ csrfToken: string }>(
        "/api/v1/auth/csrf",
      );
      await apiPost(
        "/api/v1/auth/signup",
        { email, password, name },
        csrfToken,
      );
      setNotice(
        "Check your email to verify your account, then return here to sign in.",
      );
      setMode("login");
    } catch {
      setNotice("Could not start signup. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="mt-5 grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (mode === "signup") void signup();
        else
          void signIn(email, password).then(() =>
            setNotice(
              "If sign-in did not succeed, check your password and email verification.",
            ),
          );
      }}
    >
      <h2 className="text-xl font-semibold">
        {mode === "login"
          ? (title ?? "Sign in to hold your slot")
          : "Create an account"}
      </h2>
      {mode === "signup" && (
        <label>
          Name
          <input
            className="block min-h-11 w-full rounded border p-2"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        </label>
      )}
      <label>
        Email
        <input
          className="block min-h-11 w-full rounded border p-2"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
        />
      </label>
      <label>
        Password
        <input
          className="block min-h-11 w-full rounded border p-2"
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
      </label>
      {notice && <p role="status">{notice}</p>}
      <button
        type="submit"
        disabled={pending || busy}
        className="min-h-11 rounded bg-[var(--accent)] px-4 text-white"
      >
        {mode === "login" ? "Sign in" : "Send verification email"}
      </button>
      <button
        type="button"
        className="min-h-11 underline"
        onClick={() => setMode(mode === "login" ? "signup" : "login")}
      >
        {mode === "login" ? "Create an account instead" : "Back to sign in"}
      </button>
    </form>
  );
}
