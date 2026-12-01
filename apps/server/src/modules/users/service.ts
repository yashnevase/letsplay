/** Profiles are always scoped to the authenticated user. */
import { AppError } from "../../lib/app-error";
import { findCity, findProfile, updateProfile } from "./repository";

export async function getAccount(id: string) {
  const result = await findProfile(id);
  if (!result) throw new AppError("NOT_FOUND", 404, "Not found");
  return result;
}

export async function patchAccount(
  id: string,
  data: Parameters<typeof updateProfile>[1],
) {
  if (data.cityId && !(await findCity(data.cityId)))
    throw new AppError("VALIDATION", 400, "Unknown city");
  return updateProfile(id, data);
}
