/** Demo identities are stable across runs so dependent fixtures keep their owners. */
import type { Prisma } from "@prisma/client";
import { argon2id, hash } from "argon2";

const accounts = [
  { username: "super", name: "Demo Super Admin", role: "super_admin" },
  { username: "admin", name: "Demo Admin", role: "admin" },
  { username: "meera", name: "Meera", role: "organizer" },
  { username: "kabir", name: "Kabir", role: "organizer" },
  { username: "aarav", name: "Aarav", role: "user" },
  { username: "isha", name: "Isha", role: "user" },
  { username: "dev", name: "Dev", role: "user" },
];
const demoPassword = "LetsPlayDemo!2026";

/** Prepare hashes before beginning the database transaction. */
export async function prepareAccounts() {
  const results = [];
  for (const account of accounts) {
    const passwordHash = await hash(demoPassword, {
      type: argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
    results.push({
      ...account,
      email: `${account.username}@letsplay.test`,
      passwordHash,
    });
  }
  return results;
}

/** Upsert accounts once so subsequent setup preserves password and profile changes. */
export async function seedIdentity(
  tx: Prisma.TransactionClient,
  users: Awaited<ReturnType<typeof prepareAccounts>>,
  cityId: string,
) {
  const byUsername = new Map<string, string>();
  for (const data of users) {
    const user = await tx.user.upsert({
      where: { email: data.email },
      create: { ...data, cityId, isEmailVerified: true },
      update: {},
    });
    byUsername.set(data.username, user.id);
  }

  function userId(username: string) {
    const id = byUsername.get(username);
    if (!id) throw new Error(`Missing demo identity: ${username}`);
    return id;
  }

  await tx.organizerLimit.upsert({
    where: { userId: userId("meera") },
    create: {
      userId: userId("meera"),
      maxVenuesCount: 2,
      maxActiveTournamentsCount: 3,
      maxTeamsPerTournamentCount: 64,
    },
    update: {},
  });
  await tx.organizerApplication.upsert({
    where: { id: "01M8RM8Y7H68D6A7CNX2AENSQR" },
    create: {
      id: "01M8RM8Y7H68D6A7CNX2AENSQR",
      userId: userId("isha"),
      orgName: "Campus Sports Club",
      message: "We run weekly games and want to host a city tournament.",
      status: "pending",
    },
    update: {},
  });
  return {
    ownerId: userId("meera"),
    secondOwnerId: userId("kabir"),
    playerId: userId("aarav"),
    secondPlayerId: userId("dev"),
    adminId: userId("super"),
  };
}
