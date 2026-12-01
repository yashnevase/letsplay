/** Return public account fields without selecting credentials or session metadata. */
import { prisma } from "../../lib/prisma";
const profile = {
  id: true,
  email: true,
  name: true,
  username: true,
  role: true,
  cityId: true,
  bio: true,
  avatarUrl: true,
  isEmailVerified: true,
} as const;

export const findProfile = (id: string) =>
  prisma.user.findUnique({ where: { id }, select: profile });
export const updateProfile = (
  id: string,
  data: {
    name?: string;
    cityId?: string | null;
    bio?: string | null;
    avatarUrl?: string | null;
  },
) => prisma.user.update({ where: { id }, data, select: profile });
export const findCity = (id: string) =>
  prisma.city.findFirst({
    where: { id, isActive: true },
    select: { id: true },
  });
