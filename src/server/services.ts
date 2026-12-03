import { recordActivity } from "./audit";
import { db } from "./db";
import { AppError, requireRole } from "./access";
import {
  courseSchema,
  parseCurriculum,
  grade,
  evaluate,
  type Answers,
} from "@/lib/curriculum";
import type { User, Prisma } from "@/generated/prisma/client";
import { createHash } from "node:crypto";
import { readCourseSettings } from "@/lib/course-settings";
import { lockedActivityIds } from "@/lib/content-release";
import { checkEnrollmentCapacity, createEnrollment } from "./enrollment";
type Tx = Prisma.TransactionClient;
const runInclude = {
  revision: true,
  progress: true,
  attempts: true,
  enrollment: { include: { course: true } },
} as const;
export async function lock(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${id}))`;
}
async function availableCourseSlug(tx: Tx, title: string) {
  const normalized = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 120)
    .replace(/^-|-$/g, "");
  const base = /^learnpress-[0-9a-f]{24}$/.test(normalized)
    ? `${normalized}-course`
    : normalized || "course";
  await lock(tx, "course-slug-allocation");
  let slug = base;
  for (
    let suffix = 2;
    await tx.course.findUnique({ where: { slug }, select: { id: true } });
    suffix++
  )
    slug = `${base}-${suffix}`;
  return slug;
}
export async function catalog(query = "", category = "", page = 1) {
  const where: Prisma.CourseWhereInput = {
    status: "PUBLISHED",
    publishedRevision: {
      is: {
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: "insensitive" } },
                { summary: { contains: query, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(category ? { category } : {}),
      },
    },
  };
  const [courses, total] = await Promise.all([
    db.course.findMany({
      where,
      include: {
        owner: { select: { name: true } },
        publishedRevision: true,
        _count: { select: { enrollments: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * 12,
      take: 12,
    }),
    db.course.count({ where }),
  ]);
  return { courses, total };
}
export async function editCourse(
  user: User,
  courseId: string | undefined,
  input: unknown,
  learnPressSource?: string,
) {
  requireRole(user, "INSTRUCTOR");
  const data = courseSchema.parse(input);
  const learnPressKey = learnPressSource
    ? "learnpress-" +
      createHash("sha256")
        .update(JSON.stringify([user.id, learnPressSource]))
        .digest("hex")
        .slice(0, 24)
    : undefined;
  return db.$transaction(async (tx) => {
    if (learnPressKey) {
      await lock(tx, learnPressKey);
      const existing = await tx.course.findUnique({
        where: { learnPressKey },
      });
      if (existing) return { ...existing, alreadyImported: true };
    }
    if (courseId) await lock(tx, courseId);
    const course = courseId
      ? await tx.course.findUnique({ where: { id: courseId } })
      : await tx.course.create({
          data: {
            ownerId: user.id,
            slug: await availableCourseSlug(tx, data.title),
            learnPressKey,
          },
        });
    if (!course) throw new AppError(404, "Course not found.");
    if (course.ownerId !== user.id && !user.roles.includes("ADMIN"))
      throw new AppError(403, "This course belongs to another instructor.");
    const latest = await tx.courseRevision.findFirst({
      where: { courseId: course.id },
      orderBy: { version: "desc" },
    });
    if (latest?.state === "REVIEW")
      throw new AppError(
        409,
        "This course is awaiting review. An administrator can return it to draft.",
      );
    const revisionData = {
      ...data,
      curriculum: data.curriculum as Prisma.InputJsonValue,
    };
    if (latest?.state === "DRAFT")
      await tx.courseRevision.update({
        where: { id: latest.id },
        data: revisionData,
      });
    else
      await tx.courseRevision.create({
        data: {
          ...revisionData,
          courseId: course.id,
          version: (latest?.version ?? 0) + 1,
        },
      });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: learnPressKey ? "COURSE_IMPORTED" : "COURSE_SAVED",
        targetId: course.id,
      },
    });
    return learnPressKey ? { ...course, alreadyImported: false } : course;
  });
}
export async function transitionCourse(user: User, id: string, action: string) {
  return db.$transaction(async (tx) => {
    await lock(tx, id);
    const course = await tx.course.findUnique({ where: { id } });
    if (!course) throw new AppError(404, "Course not found.");
    const revision = await tx.courseRevision.findFirst({
      where: { courseId: id },
      orderBy: { version: "desc" },
    });
    if (!revision) throw new AppError(400, "Add a curriculum first.");
    if (action === "submit") {
      requireRole(user, "INSTRUCTOR");
      if (course.ownerId !== user.id && !user.roles.includes("ADMIN"))
        throw new AppError(403, "Not your course.");
      if (revision.state !== "DRAFT")
        throw new AppError(409, "Only drafts can be submitted.");
      courseSchema.parse(revision);
      await tx.courseRevision.update({
        where: { id: revision.id },
        data: { state: "REVIEW" },
      });
    } else {
      requireRole(user, "ADMIN");
      if (action === "publish") {
        if (revision.state !== "REVIEW")
          throw new AppError(409, "Submit the draft for review first.");
        courseSchema.parse(revision);
        await tx.courseRevision.update({
          where: { id: revision.id },
          data: { state: "PUBLISHED" },
        });
        await tx.course.update({
          where: { id },
          data: { publishedRevisionId: revision.id, status: "PUBLISHED" },
        });
      } else if (action === "return") {
        if (revision.state !== "REVIEW")
          throw new AppError(409, "Only a revision in review can be returned.");
        await tx.courseRevision.update({
          where: { id: revision.id },
          data: { state: "DRAFT" },
        });
      } else if (action === "archive")
        await tx.course.update({ where: { id }, data: { status: "ARCHIVED" } });
      else throw new AppError(400, "Unknown action.");
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: `COURSE_${action.toUpperCase()}`,
        targetId: id,
      },
    });
    return { ok: true };
  });
}
export async function enroll(
  user: User,
  courseId: string,
  manual?: { actorId: string; reason: string },
) {
  return db.$transaction(async (tx) => {
    await lock(tx, courseId);
    const course = await tx.course.findUnique({
      where: { id: courseId },
      include: { publishedRevision: true },
    });
    if (!course || course.status !== "PUBLISHED" || !course.publishedRevision)
      throw new AppError(404, "This course is not available for enrollment.");
    const existing = await tx.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
      include: { runs: { orderBy: { number: "desc" }, take: 1 } },
    });
    if (existing) {
      if (
        existing.status !== "ACTIVE" ||
        (existing.expiresAt && existing.expiresAt <= new Date())
      )
        throw new AppError(
          403,
          "This enrollment is inactive. Contact your academy administrator.",
        );
      return { runId: existing.runs[0].id };
    }
    const r = course.publishedRevision;
    const settings = readCourseSettings(r.settings);
    if (!settings.enrollmentOpen)
      throw new AppError(
        409,
        "Enrollment is currently closed for this course.",
      );
    if (!manual && settings.priceCents)
      throw new AppError(402, "Complete checkout to enroll in this course.");
    const pending = await tx.courseCheckout.findFirst({
      where: { userId: user.id, courseId, status: "PENDING" },
    });
    if (pending)
      throw new AppError(
        409,
        "A checkout is already in progress for this learner.",
      );
    await checkEnrollmentCapacity(tx, r);
    const result = await createEnrollment(tx, user.id, r);
    await recordActivity(tx, {
      actorId: manual?.actorId ?? user.id,
      subjectId: manual ? user.id : undefined,
      action: manual ? "MANUAL_ENROLLMENT" : "COURSE_ENROLLED",
      targetId: courseId,
      detail: manual?.reason,
    });
    return result;
  });
}
async function authorizedRun(
  tx: Tx,
  userId: string,
  runId: string,
  writable = false,
) {
  const run = await tx.enrollmentRun.findUnique({
    where: { id: runId },
    include: runInclude,
  });
  if (!run || run.enrollment.userId !== userId)
    throw new AppError(404, "Learning record not found.");
  if (run.enrollment.status !== "ACTIVE")
    throw new AppError(403, "Your enrollment has been revoked.");
  if (run.enrollment.expiresAt && run.enrollment.expiresAt <= new Date())
    throw new AppError(403, "Your access to this course has expired.");
  if (writable) {
    const latest = await tx.enrollmentRun.findFirstOrThrow({
      where: { enrollmentId: run.enrollmentId },
      orderBy: { number: "desc" },
      select: { id: true },
    });
    if (latest.id !== runId)
      throw new AppError(
        409,
        "This is a historical course run. Continue from your current run in My learning.",
      );
  }
  return run;
}
export async function learningRun(userId: string, runId: string) {
  const run = await authorizedRun(db, userId, runId);
  const revisionRunCount = await db.enrollmentRun.count({
    where: {
      enrollmentId: run.enrollmentId,
      revisionId: run.revisionId,
      number: { lte: run.number },
    },
  });
  return { ...run, revisionRunCount };
}
async function updateCompletion(tx: Tx, runId: string, user: User) {
  const run = await tx.enrollmentRun.findUniqueOrThrow({
    where: { id: runId },
    include: runInclude,
  });
  const settings = readCourseSettings(run.revision.settings);
  const done = evaluate(
    parseCurriculum(run.revision.curriculum),
    run.progress.map((p) => p.itemId),
    run.attempts.filter((a) => a.submittedAt),
    run.revision.evaluation,
    run.revision.passPercent,
    settings.finalQuizId,
  );
  if (done && !run.completedAt) {
    await tx.enrollmentRun.update({
      where: { id: runId },
      data: {
        status: "PASSED",
        completedAt: new Date(),
        certificateRecipient: settings.certificate ? user.name : null,
      },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: "COURSE_COMPLETED",
      targetId: runId,
    });
  }
  return done;
}
function requireUnlockedActivity(
  run: Awaited<ReturnType<typeof authorizedRun>>,
  items: ReturnType<typeof parseCurriculum>,
  itemId: string,
) {
  if (
    readCourseSettings(run.revision.settings).sequentialRelease &&
    lockedActivityIds(items, run.progress, run.attempts).has(itemId)
  ) {
    throw new AppError(403, "Complete the earlier required activities first.");
  }
}
export async function completeLesson(
  user: User,
  runId: string,
  itemId: string,
) {
  return db.$transaction(async (tx) => {
    await lock(tx, runId);
    const run = await authorizedRun(tx, user.id, runId, true);
    const items = parseCurriculum(run.revision.curriculum);
    const item = items.find(
      (i) => i.id === itemId && i.type === "LESSON",
    );
    if (!item) throw new AppError(404, "Lesson not found.");
    requireUnlockedActivity(run, items, itemId);
    if (!run.progress.some((progress) => progress.itemId === itemId)) {
      await tx.lessonProgress.create({ data: { runId, itemId } });
      await recordActivity(tx, {
        actorId: user.id,
        action: "LESSON_COMPLETED",
        targetId: runId,
        detail: itemId,
      });
    }
    return { completed: await updateCompletion(tx, runId, user) };
  });
}
export async function startQuiz(user: User, runId: string, itemId: string) {
  return db.$transaction(async (tx) => {
    await lock(tx, runId);
    const run = await authorizedRun(tx, user.id, runId, true);
    const items = parseCurriculum(run.revision.curriculum);
    const item = items.find(
      (i) => i.id === itemId && i.type === "QUIZ",
    );
    if (!item) throw new AppError(404, "Quiz not found.");
    requireUnlockedActivity(run, items, itemId);
    const attempts = run.attempts
      .filter((a) => a.itemId === itemId)
      .sort((a, b) => b.number - a.number);
    const active = attempts.find((a) => !a.submittedAt);
    if (active && (!active.expiresAt || active.expiresAt > new Date()))
      return active;
    if (active) {
      await tx.quizAttempt.update({
        where: { id: active.id },
        data: { submittedAt: new Date(), score: 0, passed: false },
      });
      await recordActivity(tx, {
        actorId: user.id,
        action: "QUIZ_EXPIRED",
        targetId: active.id,
      });
    }
    if (attempts.length >= item.attemptLimit)
      return { error: "You have used all attempts." };
    const attempt = await tx.quizAttempt.create({
      data: {
        runId,
        itemId,
        number: attempts.length + 1,
        expiresAt: item.timeLimit
          ? new Date(Date.now() + item.timeLimit * 60000)
          : null,
      },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: "QUIZ_STARTED",
      targetId: attempt.id,
    });
    return attempt;
  });
}
export async function answerQuiz(
  user: User,
  attemptId: string,
  answers: Answers,
  submit: boolean,
) {
  const initial = await db.quizAttempt.findUnique({ where: { id: attemptId } });
  if (!initial) throw new AppError(404, "Attempt not found.");
  return db.$transaction(async (tx) => {
    await lock(tx, initial.runId);
    const run = await authorizedRun(tx, user.id, initial.runId, true);
    const attempt = await tx.quizAttempt.findUniqueOrThrow({
      where: { id: attemptId },
    });
    if (attempt.submittedAt)
      return { score: attempt.score, passed: attempt.passed, submitted: true };
    const items = parseCurriculum(run.revision.curriculum);
    const item = items.find(
      (i) => i.id === attempt.itemId,
    )!;
    requireUnlockedActivity(run, items, attempt.itemId);
    const expired = !!attempt.expiresAt && attempt.expiresAt <= new Date();
    if (!submit && !expired) {
      await tx.quizAttempt.update({
        where: { id: attemptId },
        data: { answers },
      });
      await recordActivity(tx, {
        actorId: user.id,
        action: "QUIZ_SAVED",
        targetId: attemptId,
      });
      return { saved: true };
    }
    const score = expired ? 0 : grade(item.questions, answers);
    await tx.quizAttempt.update({
      where: { id: attemptId },
      data: {
        answers: expired ? (attempt.answers as Prisma.InputJsonValue) : answers,
        score,
        passed: score >= item.passPercent,
        submittedAt: new Date(),
      },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: expired ? "QUIZ_EXPIRED" : "QUIZ_SUBMITTED",
      targetId: attemptId,
    });
    return {
      score,
      passed: score >= item.passPercent,
      expired,
      completed: await updateCompletion(tx, run.id, user),
    };
  });
}
export async function retake(user: User, runId: string) {
  return db.$transaction(async (tx) => {
    const initial = await authorizedRun(tx, user.id, runId);
    await lock(tx, initial.enrollmentId);
    const latest = await tx.enrollmentRun.findFirstOrThrow({
      where: { enrollmentId: initial.enrollmentId },
      orderBy: { number: "desc" },
    });
    if (latest.id !== runId) return { runId: latest.id };
    if (!latest.completedAt)
      throw new AppError(409, "Complete the current course run first.");
    const revisionRunCount = await tx.enrollmentRun.count({
      where: { enrollmentId: initial.enrollmentId, revisionId: initial.revisionId },
    });
    if (revisionRunCount > initial.revision.retakeLimit)
      throw new AppError(409, "No course retakes remaining.");
    const next = await tx.enrollmentRun.create({
      data: {
        enrollmentId: initial.enrollmentId,
        revisionId: initial.revisionId,
        number: latest.number + 1,
      },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: "COURSE_RETAKEN",
      targetId: next.id,
    });
    return { runId: next.id };
  });
}
