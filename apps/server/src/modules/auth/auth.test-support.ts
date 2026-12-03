/** Drive the actual HTTP cookie protocol without relying on insecure test cookies. */
import { randomUUID } from "node:crypto";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../../app";
import { env } from "../../config/env";
import { hashPassword } from "../../lib/credentials";
import { prisma } from "../../lib/prisma";
import { renderMail } from "../../lib/mailer/templates";

export const origin = new URL(env.APP_BASE_URL).origin;
export const password = "Correct-Example-Password1";
export const nextPassword = "Updated-Example-Password2";
export const requiresDatabase = process.env.RUN_DATABASE_TESTS === "true";
export const uniqueEmail = () => `${randomUUID()}@fixture.test`;
export const api = (app = createApp()) => request(app);
type Client = ReturnType<typeof api>;
type Response = request.Response;

function headers(response: Response) {
  const values: unknown = response.headers["set-cookie"];
  return Array.isArray(values) ? (values as string[]) : [];
}

export function sessionCookies(response: Response) {
  return Object.fromEntries(
    headers(response).map((value) => {
      const [pair = ""] = value.split(";");
      const equals = pair.indexOf("=");
      return [pair.slice(0, equals), pair.slice(equals + 1)];
    }),
  );
}

export function mutate(
  client: Client,
  path: string,
  cookies: Record<string, string>,
  body: object = {},
  method: "post" | "patch" | "delete" = "post",
) {
  return client[method]("/api/v1" + path)
    .set("Origin", origin)
    .set(
      "Cookie",
      Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
    )
    .set("X-CSRF-Token", cookies.lp_csrf ?? "")
    .send(body);
}

export async function getCsrf(client: Client) {
  return sessionCookies(await client.get("/api/v1/auth/csrf").expect(200));
}

export async function login(client: Client, email: string, secret = password) {
  const csrf = await getCsrf(client);
  const response = await mutate(client, "/auth/login", csrf, {
    email,
    password: secret,
  }).expect(200);
  return { response, cookies: sessionCookies(response) };
}

export async function createUser(
  email: string,
  role = "user",
  verified = true,
) {
  return prisma.user.create({
    data: {
      email,
      name: "Auth Test",
      username: randomUUID(),
      role,
      passwordHash: await hashPassword(password),
      isEmailVerified: verified,
    },
  });
}

export async function mailedToken(email: string, template: string) {
  const row = await prisma.emailOutbox.findFirstOrThrow({
    where: { to: email, template },
    orderBy: { createdAt: "desc" },
  });
  const url = /https?:\/\/[^\s]+/.exec(
    renderMail(row.template, row.payload).text,
  )?.[0];
  if (!url) throw new Error("Missing account link");
  const token = new URLSearchParams(new URL(url).hash.slice(1)).get("token");
  expect(token).toBeTruthy();
  expect(JSON.stringify(row.payload)).not.toContain(token);
  return token;
}
