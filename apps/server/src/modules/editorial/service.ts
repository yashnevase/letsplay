/** Validate scope before applying audited editorial changes. */
import { AppError } from "../../lib/app-error";
import { unitOfWork } from "../../lib/prisma";
import { editorialRepository } from "./repository";
import { invalidateHome } from "../home/service";
import type {
  AnnouncementInput,
  AnnouncementPatch,
  BannerInput,
  BannerPatch,
  Target,
} from "./schema";
const read = editorialRepository();
const transact = unitOfWork(editorialRepository);
const missing = () =>
  new AppError("NOT_FOUND", 404, "Content or target not found");
type Repo = ReturnType<typeof editorialRepository>;
export function listEditorial(
  kind: "announcement" | "banner",
  limit: number,
  cursor?: string,
) {
  return kind === "announcement"
    ? read.staffAnnouncements(limit, cursor)
    : read.banners(limit, cursor);
}
export async function visibleAnnouncements(target: Target) {
  if (!(await read.target(target, undefined, true))) throw missing();
  return read.announcements(target, new Date());
}
async function assertScope(
  repo: Repo,
  target: { scope: string; targetId: string | null | undefined },
  ownerId?: string,
) {
  if (target.scope === "global" && ownerId)
    throw new AppError(
      "FORBIDDEN",
      403,
      "Global announcements require staff access",
    );
  if (
    !["global", "venue", "tournament"].includes(target.scope) ||
    !(await repo.target(
      {
        scope: target.scope as Target["scope"],
        targetId: target.targetId ?? undefined,
      },
      ownerId,
    ))
  )
    throw missing();
}
export async function writeAnnouncement(
  actorId: string,
  ownerId: string | undefined,
  id: string | undefined,
  input?: AnnouncementInput | AnnouncementPatch,
) {
  const row = await transact(async (repo) => {
    const row = id
      ? await changeAnnouncement(repo, id, ownerId, input)
      : await addAnnouncement(repo, actorId, ownerId, input);
    await repo.audit(
      actorId,
      input
        ? id
          ? "announcement:update"
          : "announcement:create"
        : "announcement:delete",
      "announcement",
      row.id,
    );
    return row;
  });
  invalidateHome();
  return row;
}

async function addAnnouncement(
  repo: Repo,
  actorId: string,
  ownerId?: string,
  input?: AnnouncementInput | AnnouncementPatch,
) {
  if (!input || !("scope" in input)) throw missing();
  await assertScope(repo, { ...input, targetId: input.targetId }, ownerId);
  return repo.insertAnnouncement(actorId, input);
}

function assertWindow({
  startsAt,
  endsAt,
}: {
  startsAt: Date | null;
  endsAt: Date | null;
}) {
  if (startsAt && endsAt && endsAt <= startsAt)
    throw new AppError("VALIDATION", 400, "The end must follow the start");
}

async function changeAnnouncement(
  repo: Repo,
  id: string,
  ownerId?: string,
  input?: AnnouncementPatch,
) {
  if (!(await repo.lockAnnouncement(id)).count) throw missing();
  const existing = await repo.announcement(id);
  if (ownerId && existing.createdById !== ownerId) throw missing();
  await assertScope(repo, existing, ownerId);
  if (!input) return repo.deleteAnnouncement(id);
  assertWindow({ ...existing, ...input });
  return repo.updateAnnouncement(id, input);
}

export async function writeBanner(
  actorId: string,
  id: string | undefined,
  input?: BannerInput | BannerPatch,
) {
  const row = await transact(async (repo) => {
    const row = await changeBanner(repo, id, input);
    await repo.audit(
      actorId,
      input ? (id ? "banner:update" : "banner:create") : "banner:delete",
      "banner",
      row.id,
    );
    return row;
  });
  invalidateHome();
  return row;
}

async function changeBanner(repo: Repo, id?: string, input?: BannerPatch) {
  if (!id) {
    if (!input) throw missing();
    return repo.insertBanner(input as BannerInput);
  }
  if (!(await repo.lockBanner(id)).count) throw missing();
  if (!input) return repo.deleteBanner(id);
  assertWindow({ ...(await repo.banner(id)), ...input });
  return repo.updateBanner(id, input);
}
