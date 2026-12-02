/** Expose global editorial administration and owner-scoped announcement mutations. */
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { csrfProtect } from "../../middleware/csrf-protect";
import { requirePermission } from "../../middleware/require-permission";
import { validate } from "../../middleware/validate";
import { empty, page, params } from "../community/schema";
import * as c from "./controller";
import * as s from "./schema";
export const editorialRoutes = Router();
editorialRoutes.get(
  "/announcements",
  validate(s.announcementQuery, "query"),
  c.announcements,
);
const staff = [authenticate, requirePermission("announcement:manage:any")];
const owner = [authenticate, requirePermission("announcement:manage:own")];
const cms = [authenticate, requirePermission("cms:manage")];
editorialRoutes.get(
  "/admin/announcements",
  ...staff,
  validate(page, "query"),
  c.list("announcement"),
);
editorialRoutes.get(
  "/admin/banners",
  ...cms,
  validate(page, "query"),
  c.list("banner"),
);
for (const { path, guard, handler, schema, patch } of [
  {
    path: "/admin/announcements",
    guard: staff,
    handler: c.announcement(false),
    schema: s.announcementInput,
    patch: s.announcementPatch,
  },
  {
    path: "/manage/announcements",
    guard: owner,
    handler: c.announcement(true),
    schema: s.announcementInput,
    patch: s.announcementPatch,
  },
  {
    path: "/admin/banners",
    guard: cms,
    handler: c.banner,
    schema: s.bannerInput,
    patch: s.bannerPatch,
  },
]) {
  editorialRoutes.post(path, ...guard, csrfProtect, validate(schema), handler);
  editorialRoutes.patch(
    path + "/:id",
    ...guard,
    csrfProtect,
    validate(params, "params"),
    validate(patch),
    handler,
  );
  editorialRoutes.delete(
    path + "/:id",
    ...guard,
    csrfProtect,
    validate(params, "params"),
    validate(empty),
    handler,
  );
}
