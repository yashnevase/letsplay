/** Expose the computed availability grid by the public resource identifier. */
import { Router } from "express";
import { validate } from "../../middleware/validate";
import { slotPath, slotQuery } from "../discovery/schema";
import { slots } from "./controller";

export const slotRoutes = Router();
slotRoutes.get(
  "/resources/:id/slots",
  validate(slotPath, "params"),
  validate(slotQuery, "query"),
  slots,
);
