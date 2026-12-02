/** Translate validated schedule operations to the shared HTTP response envelope. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import { generateDraft, repairDraft } from "./draft-service";
import { publishDraft } from "./publish-service";
import type { PublishInput, RepairInput } from "./schema";

export const generate: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await generateDraft(
      res.locals.params.id,
      actor(res),
      (res.locals.input as { seed: number }).seed,
    ),
  );

export const repair: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await repairDraft(
      res.locals.params.id,
      actor(res),
      res.locals.input as RepairInput,
    ),
  );

export const publish: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await publishDraft(
      res.locals.params.id,
      actor(res),
      res.locals.input as PublishInput,
    ),
  );
