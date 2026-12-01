/** SMTP is isolated from the outbox worker and never runs in a DB transaction. */
import nodemailer from "nodemailer";
import { env } from "../../config/env";

export interface Mailer {
  send(message: {
    id: string;
    to: string;
    subject: string;
    text: string;
  }): Promise<void>;
}

export function smtpMailer(): Mailer {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    requireTLS: env.NODE_ENV === "production",
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    auth: env.SMTP_USER
      ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
      : undefined,
  });
  return {
    async send({ id, ...message }) {
      await transport.sendMail({
        ...message,
        from: env.SMTP_FROM,
        messageId: `<${id}@letsplay.test>`,
      });
    },
  };
}
