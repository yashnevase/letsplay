/** Render plain-text mail with fragment links to keep bearer tokens out of URL logs. */
import { z } from "zod";
import { env } from "../../config/env";
import { signedNonce } from "../credentials";

const nonce = z.object({ nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const organizer = z.object({ approved: z.boolean() });

export function renderMail(template: string, payload: unknown) {
  if (template === "booking_confirmation") {
    const { code } = z
      .object({ code: z.string().min(1).max(100) })
      .parse(payload);
    return {
      subject: "LetsPlay booking confirmed",
      text: `Your booking is confirmed. Confirmation code: ${code}. TEST MODE — no real money.`,
    };
  }
  if (template === "organizer_decision") {
    const result = organizer.parse(payload).approved ? "approved" : "rejected";
    return {
      subject: "LetsPlay organizer application",
      text: `Your application was ${result}. Check your account for details.`,
    };
  }
  if (template !== "verify_email" && template !== "reset_password")
    throw new Error("Unknown mail template");
  const verify = template === "verify_email";
  const subject = verify
    ? "Verify your LetsPlay email"
    : "Reset your LetsPlay password";
  const url = new URL(
    verify ? "/verify-email" : "/reset-password",
    env.APP_BASE_URL,
  );
  url.hash = new URLSearchParams({
    token: signedNonce(template, nonce.parse(payload).nonce),
  }).toString();
  return {
    subject,
    text: `${subject}: ${url}\n\nIf you did not request this, ignore this message.`,
  };
}
