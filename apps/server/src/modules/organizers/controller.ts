/** Route organizer requests and staff decisions to the transactional service. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { actor } from "../../middleware/authenticate";
import * as schema from "./schema";
import {
  applyForOrganizer,
  decideApplication,
  getApplication,
  ownApplication,
  setOrganizerLimits,
} from "./service";

export const apply: RequestHandler = async (_req, res) =>
  sendSuccess(
    res.status(201),
    await applyForOrganizer(
      actor(res).id,
      schema.apply.parse(res.locals.input),
    ),
  );
export const own: RequestHandler = async (_req, res) =>
  sendSuccess(res, await ownApplication(actor(res).id));
export const application: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await getApplication(schema.applicationParams.parse(res.locals.params).id),
  );
export const decision: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await decideApplication(
      schema.applicationParams.parse(res.locals.params).id,
      actor(res).id,
      schema.review.parse(res.locals.input),
    ),
  );
export const limits: RequestHandler = async (_req, res) =>
  sendSuccess(
    res,
    await setOrganizerLimits(
      schema.organizerParams.parse(res.locals.params).userId,
      actor(res).id,
      schema.limits.parse(res.locals.input),
    ),
  );
