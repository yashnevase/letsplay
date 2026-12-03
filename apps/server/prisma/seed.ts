/** Populate the development database without overwriting edits to existing demo rows. */
import { isLocalDatabase } from "./local-database.cjs";
import { env } from "../src/config/env";
import { prisma } from "../src/lib/prisma";
import { seedReference } from "./reference-data";
import { nextDemoEvening, seedBookings, seedTournament } from "./seed/activity";
import { referenceId, seedCatalog } from "./seed/catalog";
import { seedCommunity } from "./seed/community";
import { prepareAccounts, seedIdentity } from "./seed/identity";

async function seed() {
  if (env.NODE_ENV === "production")
    throw new Error("Demo seed refuses to run in production.");
  if (!isLocalDatabase(env.DATABASE_URL))
    throw new Error("Demo seed requires a local database.");
  const now = new Date();
  const evening = nextDemoEvening(now);
  const accounts = await prepareAccounts();
  await prisma.$transaction(
    async (tx) => {
      const refs = await seedReference(tx);
      const identity = await seedIdentity(
        tx,
        accounts,
        referenceId(refs.cityBySlug, "bengaluru"),
      );
      const catalog = await seedCatalog(tx, refs, identity);
      const context = { ...identity, ...catalog };
      const tournamentId = await seedTournament(tx, context, evening);
      await seedBookings(tx, context, now, evening);
      await seedCommunity(tx, context, tournamentId, now, evening);
    },
    { timeout: 30_000 },
  );
  console.log("LetsPlay demo data is ready.");
}

void seed()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Demo seed failed.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
