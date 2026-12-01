/** Serialize application and quota decisions on the affected user row. */
import { DEFAULT_ORGANIZER_LIMITS } from "../../constants/auth";
import { AppError } from "../../lib/app-error";
import { organizerMail } from "../../lib/mailer/message";
import { requireOwned } from "../../lib/ownership";
import { unitOfWork } from "../../lib/prisma";
import { organizerRepository } from "./repository";
import type { Limits, Review } from "./schema";

const repo = organizerRepository();
const transact = unitOfWork(organizerRepository);
const missing = () => new AppError("NOT_FOUND", 404, "Not found");

export function applyForOrganizer(
  userId: string,
  data: { orgName: string; message: string },
) {
  return transact(async (tx) => {
    if (!(await tx.lockUser(userId)).count) throw missing();
    const user = await tx.user(userId);
    if (!user?.isEmailVerified)
      throw new AppError("FORBIDDEN", 403, "Verify your email first");
    if (user.role !== "user" || (await tx.pending(userId)))
      throw new AppError(
        "CONFLICT",
        409,
        "Application already active or user already has organizer access",
      );
    return tx.create({ userId, ...data });
  });
}

export async function ownApplication(userId: string) {
  const application = await repo.latest(userId);
  return application ? requireOwned(application, userId) : null;
}

export async function getApplication(id: string) {
  const application = await repo.byId(id);
  if (!application) throw missing();
  return application;
}

export async function decideApplication(
  id: string,
  reviewerId: string,
  input: Review,
) {
  const application = await getApplication(id);
  return transact(async (tx) => {
    if (!(await tx.lockUser(application.userId)).count) throw missing();
    const user = await tx.user(application.userId);
    if (!user || user.role !== "user")
      throw new AppError("CONFLICT", 409, "Applicant is no longer eligible");
    if (
      !(
        await tx.decide(id, {
          status: input.decision,
          reviewedById: reviewerId,
          reviewNote: input.note,
        })
      ).count
    )
      throw new AppError("CONFLICT", 409, "Application already reviewed");
    if (input.decision === "approved") {
      if (!user.isEmailVerified)
        throw new AppError("CONFLICT", 409, "Applicant email is not verified");
      await tx.promote(application.userId);
      await tx.upsertLimits(
        application.userId,
        input.limits ?? DEFAULT_ORGANIZER_LIMITS,
      );
    }
    await tx.audit(
      reviewerId,
      "organizer:decision",
      "organizer_application",
      id,
      { decision: input.decision },
    );
    await tx.queue(organizerMail(user.email, input.decision === "approved"));
    return tx.byId(id);
  });
}

export function setOrganizerLimits(
  userId: string,
  reviewerId: string,
  limits: Limits,
) {
  return transact(async (tx) => {
    if (
      !(await tx.lockUser(userId)).count ||
      (await tx.user(userId))?.role !== "organizer"
    )
      throw missing();
    const { venues, tournaments, teams } = await tx.usage(userId);
    if (
      venues > limits.maxVenuesCount ||
      tournaments > limits.maxActiveTournamentsCount ||
      teams > limits.maxTeamsPerTournamentCount
    )
      throw new AppError(
        "LIMIT_REACHED",
        409,
        "Limits cannot be lower than current organizer usage",
      );
    const result = await tx.upsertLimits(userId, limits);
    await tx.audit(reviewerId, "organizer:limits", "user", userId, limits);
    return result;
  });
}
