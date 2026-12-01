/** Send probe results through the shared response contract. */
import type { RequestHandler } from "express";
import { sendSuccess } from "../../lib/response";
import { createHealthService } from "./service";

/** Bind health policy to HTTP handlers. */
export function createHealthController(service = createHealthService()) {
  const health: RequestHandler = async (_req, res) =>
    sendSuccess(res, await service.health());
  const ready: RequestHandler = async (_req, res) =>
    sendSuccess(res, await service.ready());
  return { health, ready };
}
