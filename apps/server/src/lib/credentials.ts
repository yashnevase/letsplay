/** Store slow password hashes and fast hashes of high-entropy bearer tokens. */
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { argon2id, hash, verify } from "argon2";
import { env } from "../config/env";

export const opaqueToken = () => randomBytes(32).toString("base64url");
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const options = {
  type: argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;
export const hashPassword = (password: string) => hash(password, options);
const dummyHash =
  "$argon2id$v=19$m=19456,t=2,p=1$P4TOSAdySCX1SAFub1t4Jw$j8vx6fQx/XpvrHywwn6SCC7UaqXewwoqNafNs7u/TZg";

/** Always perform a password check even if the account does not exist. */
export const verifyPassword = (stored: string | undefined, password: string) =>
  verify(stored ?? dummyHash, password);

export function signedNonce(purpose: string, nonce: string) {
  return (
    nonce +
    "." +
    createHmac("sha256", env.JWT_ACCESS_SECRET)
      .update(purpose + ":" + nonce)
      .digest("base64url")
  );
}

export function equalSecret(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
