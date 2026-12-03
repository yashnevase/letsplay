/** Initialize only public reference rows, without invoking any demo fixtures. */
import { prisma } from "../src/lib/prisma";
import { seedReference } from "./reference-data";

void prisma
  .$transaction(seedReference)
  .then(({ cityBySlug, sportBySlug }) => {
    console.log(
      `Reference data ready (${cityBySlug.size} cities, ${sportBySlug.size} sports).`,
    );
  })
  .catch(() => {
    console.error("Could not initialize city and sport reference data.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
