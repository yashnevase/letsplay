/** Verify that the production probe works against the CI database matrix. */
import request from "supertest";
import { afterAll, expect, it } from "vitest";
import { createApp } from "../../app";
import { unitOfWork } from "../../lib/prisma";
import { closeDatabase, pingDatabase } from "./repository";

afterAll(closeDatabase);

it.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "checks an actual database connection",
  async () => {
    const response = await request(createApp()).get("/readyz").expect(200);
    expect(response.body.data.db).toBe("up");
  },
);

it.runIf(process.env.RUN_DATABASE_TESTS === "true")(
  "binds a repository to a transaction",
  async () => {
    const transact = unitOfWork((client) => ({
      ping: () => pingDatabase(client),
    }));
    await transact(({ ping }) => ping());
  },
);
