/** Central permission gates remain separate from resource ownership checks. */
import { permissionMap, type Permission } from "@letsplay/shared";
import type { RequestHandler } from "express";
import { AppError } from "../lib/app-error";
import { actor } from "./authenticate";

export function requirePermission(permission: Permission): RequestHandler {
  return (_req, res, next) => {
    const permissions: readonly Permission[] = permissionMap[actor(res).role];
    if (!permissions.includes(permission))
      throw new AppError("FORBIDDEN", 403, "Permission required");
    next();
  };
}
