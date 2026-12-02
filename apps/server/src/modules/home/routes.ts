/** Expose the fixed v1 home page data to guests. */
import { Router } from "express";
import { validate } from "../../middleware/validate";
import { empty } from "../community/schema";
import { get } from "./controller";
export const homeRoutes = Router();
homeRoutes.get("/home", validate(empty, "query"), get);
