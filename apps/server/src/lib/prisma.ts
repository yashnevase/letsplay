/** Own the client lifecycle and expose transaction scope without leaking Prisma types. */
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env";

export const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });

/** Bind repositories to a single database transaction before running service logic. */
export function unitOfWork<Repositories>(
  bind: (
    client: Omit<
      PrismaClient,
      "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
    >,
  ) => Repositories,
) {
  return <Result>(work: (repositories: Repositories) => Promise<Result>) =>
    prisma.$transaction((client) => work(bind(client)));
}
