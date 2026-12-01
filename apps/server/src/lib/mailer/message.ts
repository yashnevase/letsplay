/** Store a nonce, rather than a redeemable bearer token, in the mail outbox. */
export type TokenPurpose = "verify_email" | "reset_password";

export const accountMail = (
  to: string,
  template: TokenPurpose,
  nonce: string,
) => ({ to, template, payload: { nonce } });

export const organizerMail = (to: string, approved: boolean) => ({
  to,
  template: "organizer_decision",
  payload: { approved },
});
