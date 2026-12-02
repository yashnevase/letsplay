/** A single map governs API authorization and UI permission gates. */
const account = [
  "account:manage",
  "organizer:apply",
  "booking:manage:own",
] as const;
const organizer = [
  ...account,
  "venue:create",
  "venue:manage:own",
  "tournament:create",
  "tournament:manage:own",
  "booking:view:own",
  "announcement:manage:own",
] as const;
const admin = [
  ...organizer,
  "organizer:review",
  "organizer:limits",
  "venue:manage:any",
  "tournament:manage:any",
  "booking:view:any",
  "audit:view",
  "admin:overview",
  "user:moderate",
  "announcement:manage:any",
] as const;
export const permissionMap = {
  user: account,
  organizer,
  admin,
  super_admin: [...admin, "user:manage", "cms:manage", "settings:manage"],
} as const;

export type Role = keyof typeof permissionMap;
export type Permission = (typeof permissionMap)[Role][number];

/** Reject unexpected persisted roles before mapping any privilege. */
export const isRole = (value: string): value is Role =>
  Object.hasOwn(permissionMap, value);
