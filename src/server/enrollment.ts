import type { CourseRevision, Prisma } from "@/generated/prisma/client";
import { AppError } from "./access";

export async function checkEnrollmentCapacity(
  tx: Prisma.TransactionClient,
  revision: CourseRevision,
) {
  if (!revision.capacity) return;
  const [enrolled, reserved] = await Promise.all([
    tx.enrollment.count({
      where: {
        courseId: revision.courseId,
        status: "ACTIVE",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    }),
    tx.courseCheckout.count({
      where: { courseId: revision.courseId, status: "PENDING" },
    }),
  ]);
  if (enrolled + reserved >= revision.capacity)
    throw new AppError(409, "This course is full.");
}

export async function createEnrollment(
  tx: Prisma.TransactionClient,
  userId: string,
  revision: CourseRevision,
) {
  const enrollment = await tx.enrollment.create({
    data: {
      userId,
      courseId: revision.courseId,
      expiresAt: revision.accessDays
        ? new Date(Date.now() + revision.accessDays * 86400000)
        : null,
      runs: { create: { number: 1, revisionId: revision.id } },
    },
    include: { runs: true },
  });
  return { runId: enrollment.runs[0].id };
}
