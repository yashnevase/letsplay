/** Probe the connection with a statement supported by all target engines. */
import { prisma } from "../../lib/prisma";

/** Check connectivity without depending on domain tables. */
export async function pingDatabase(
  client: Pick<typeof prisma, "$queryRaw"> = prisma,
): Promise<void> {
  await client.$queryRaw`SELECT 1`;
}

/** Close the probe connection after integration tests. */
export const closeDatabase = () => prisma.$disconnect();
