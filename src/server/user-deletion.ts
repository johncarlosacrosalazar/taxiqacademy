import { AppError } from "./access";
import { recordActivity } from "./audit";
import { db } from "./db";

export async function changeUserDeletion(
  actorId: string,
  id: string,
  action: "soft-delete" | "restore" | "delete-permanently",
) {
  if (actorId === id)
    throw new AppError(409, "You cannot delete your own account.");

  return db
    .$transaction(
      async (tx) => {
        const actor = await tx.user.findUnique({
          where: { id: actorId, deletedAt: null, roles: { has: "ADMIN" } },
          select: { id: true },
        });
        if (!actor)
          throw new AppError(403, "Administrator access is required.");
        const target = await tx.user.findUnique({
          where: { id },
          select: { id: true, email: true, deletedAt: true },
        });
        if (!target) throw new AppError(404, "User not found.");
        if (action === "soft-delete" && target.deletedAt) return { ok: true };
        if (action === "restore" && !target.deletedAt) return { ok: true };
        if (action === "delete-permanently" && !target.deletedAt)
          throw new AppError(
            409,
            "Soft-delete this account before permanently deleting it.",
          );

        if (action === "delete-permanently") {
          const enrollmentScope = {
            OR: [{ userId: id }, { course: { ownerId: id } }],
          };
          const checkoutScope = {
            OR: [{ userId: id }, { revision: { course: { ownerId: id } } }],
          };
          const pendingPayment = await tx.courseCheckout.findFirst({
            where: {
              ...checkoutScope,
              provider: { in: ["STRIPE", "STRIPE_TEST"] },
              status: "PENDING",
              expiresAt: { gt: new Date() },
            },
            select: { id: true },
          });
          if (pendingPayment)
            throw new AppError(
              409,
              "Wait for open Stripe checkouts to complete or expire before permanently deleting this account.",
            );

          const [courses, enrollments, checkouts, entries, application] =
            await Promise.all([
              tx.course.findMany({
                where: { ownerId: id },
                select: { id: true },
              }),
              tx.enrollment.findMany({
                where: enrollmentScope,
                select: {
                  id: true,
                  runs: {
                    select: { id: true, attempts: { select: { id: true } } },
                  },
                },
              }),
              tx.courseCheckout.findMany({
                where: checkoutScope,
                select: { id: true },
              }),
              tx.contentBankEntry.findMany({
                where: { ownerId: id },
                select: { id: true },
              }),
              tx.instructorApplication.findUnique({
                where: { userId: id },
                select: { id: true },
              }),
            ]);
          const auditTargets = [
            id,
            ...courses.map(({ id }) => id),
            ...checkouts.map(({ id }) => id),
            ...entries.map(({ id }) => id),
          ];
          if (application) auditTargets.push(application.id);
          for (const enrollment of enrollments) {
            auditTargets.push(enrollment.id);
            for (const run of enrollment.runs)
              auditTargets.push(run.id, ...run.attempts.map(({ id }) => id));
          }
          await tx.auditLog.deleteMany({
            where: {
              OR: [
                { actorId: id },
                { subjectId: id },
                { targetId: { in: auditTargets } },
              ],
            },
          });
          await tx.user.delete({ where: { id } });
        } else {
          await tx.user.update({
            where: { id },
            data: { deletedAt: action === "soft-delete" ? new Date() : null },
          });
          if (action === "soft-delete")
        await tx.session.deleteMany({
          where: { OR: [{ userId: id }, { impersonatedBy: id }] },
        });
          await recordActivity(tx, {
            actorId,
            subjectId: id,
            targetId: id,
            action:
              action === "soft-delete"
                ? "ACCOUNT_SOFT_DELETED"
                : "ACCOUNT_RESTORED",
          });
        }
        await tx.verification.deleteMany({
          where: {
            OR: [
              { identifier: target.email },
              { identifier: { startsWith: "reset-password:" }, value: id },
            ],
          },
        });
        return { ok: true };
      },
      { isolationLevel: "Serializable" },
    )
    .catch((error: unknown) => {
      if (
        typeof error === "object" &&
        error &&
        "code" in error &&
        error.code === "P2034"
      )
        throw new AppError(409, "Account data changed. Reload and try again.");
      throw error;
    });
}
