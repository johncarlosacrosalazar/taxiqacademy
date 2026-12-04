import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { AppError, requireUser, requireRole } from "@/server/access";
import { recordActivity } from "@/server/audit";
import { db } from "@/server/db";
import { isTrustedOrigin } from "@/server/origins";
import {
  catalog,
  editCourse,
  transitionCourse,
  enroll,
  completeLesson,
  startQuiz,
  answerQuiz,
  retake,
} from "@/server/services";
import { parseCurriculum, curriculumSchema } from "@/lib/curriculum";
import {
  importLearnPress,
  LearnPressImportError,
} from "@/server/import-learnpress";
import { startCheckout } from "@/server/checkout";
import { changeUserDeletion } from "@/server/user-deletion";
import { saveStripeSettings, stripeSettingsSchema } from "@/server/payment-settings";
import { saveSmtpSettings, smtpSettingsSchema } from "@/server/smtp-settings";
import { couponInputSchema, createAcademyCoupon, deactivateAcademyCoupon, promotionIdSchema } from "@/server/coupons";
type Context = { params: Promise<{ path: string[] }> };
const answersSchema = z.record(
  z.string().max(100),
  z.array(z.string().max(1000)).max(20),
);
async function handle(request: NextRequest, context: Context) {
  try {
    const { path } = await context.params;
    const [area, id, action] = path;
    if (request.method === "GET" && area === "library") {
      const user = await requireUser();
      requireRole(user, "INSTRUCTOR");
      return NextResponse.json(
        await db.contentBankEntry.findMany({
          where: { ownerId: user.id },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
      );
    }
    if (request.method === "GET" && area === "courses" && !id) {
      const result = await catalog(
        request.nextUrl.searchParams.get("q")?.slice(0, 200) ?? "",
        request.nextUrl.searchParams.get("category") ?? "",
        Math.max(
          1,
          Math.min(
            10000,
            Number(request.nextUrl.searchParams.get("page")) || 1,
          ),
        ),
      );
      return NextResponse.json({
        total: result.total,
        courses: result.courses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.publishedRevision!.title,
          summary: c.publishedRevision!.summary,
          category: c.publishedRevision!.category,
          instructor: c.owner.name,
        })),
      });
    }
    const origin = request.headers.get("origin");
    if (!isTrustedOrigin(origin))
      throw new AppError(403, "Invalid request origin.");
    if (
      request.method === "POST" &&
      path.length === 1 &&
      area === "learnpress-import"
    ) {
      const user = await requireUser();
      requireRole(user, "INSTRUCTOR");
      return NextResponse.json(await importLearnPress(request, user));
    }
    if (Number(request.headers.get("content-length") ?? 0) > 1_000_000)
      throw new AppError(413, "Request is too large.");
    const user = await requireUser();
    const raw = await request.text();
    if (raw.length > 1_000_000)
      throw new AppError(413, "Request is too large.");
    const body = raw ? JSON.parse(raw) : {};
    if (request.method === "POST" && area === "settings" && id === "smtp" && path.length === 2) {
      requireRole(user, "ADMIN");
      await saveSmtpSettings(user.id, smtpSettingsSchema.parse(body));
      return NextResponse.json({ ok: true });
    }
    if (request.method === "POST" && area === "coupons") {
      requireRole(user, "ADMIN");
      if (path.length === 1)
        return NextResponse.json(await createAcademyCoupon(user.id, couponInputSchema.parse(body)), { status: 201 });
      if (path.length === 3 && action === "deactivate")
        return NextResponse.json(await deactivateAcademyCoupon(user.id, promotionIdSchema.parse(id)));
      throw new AppError(404, "Unknown coupon action.");
    }
    if (request.method === "POST" && area === "settings" && id === "stripe" && path.length === 2) {
      requireRole(user, "ADMIN");
      await saveStripeSettings(user.id, stripeSettingsSchema.parse(body));
      return NextResponse.json({ ok: true });
    }
    if (
      request.method === "POST" &&
      area === "users" &&
      id &&
      path.length === 3
    ) {
      requireRole(user, "ADMIN");
      const operation = z.enum(["soft-delete", "restore", "delete-permanently"]).parse(action);
      return NextResponse.json(await changeUserDeletion(user.id, id, operation));
    }
    if (
      request.method === "POST" &&
      area === "courses" &&
      id &&
      action === "checkout" &&
      path.length === 3
    )
      return NextResponse.json(
        await startCheckout(user, id, body?.simulate === true),
      );
    let result: unknown;
    if (area === "library" && request.method === "POST") {
      requireRole(user, "INSTRUCTOR");
      const item = curriculumSchema.parse([body])[0];
      result = await db.$transaction(async (tx) => {
        const entry = await tx.contentBankEntry.create({
          data: {
            ownerId: user.id,
            title: item.title,
            type: item.type,
            content: item,
          },
        });
        await recordActivity(tx, {
          actorId: user.id,
          action: "LIBRARY_ITEM_CREATED",
          targetId: entry.id,
        });
        return entry;
      });
    } else if (area === "management" && request.method === "POST") {
      requireRole(user, "ADMIN");
      const input = z
        .object({
          email: z.email(),
          courseId: z.string(),
          reason: z.string().min(5).max(1000),
        })
        .parse(body);
      const target = await db.user.findUnique({
        where: { email: input.email.toLowerCase(), deletedAt: null },
      });
      if (!target)
        throw new AppError(404, "No registered user has that email address.");
      if (id === "enroll") {
        await enroll(target, input.courseId, {
          actorId: user.id,
          reason: input.reason,
        });
        result = { ok: true };
      } else
        result = await db.$transaction(async (tx) => {
          if (["instructor", "student"].includes(id)) {
            if (target.roles.includes("ADMIN"))
              throw new AppError(
                409,
                "Administrator roles cannot be changed here.",
              );
            await tx.user.update({
              where: { id: target.id },
              data: {
                roles:
                  id === "instructor" ? ["STUDENT", "INSTRUCTOR"] : ["STUDENT"],
              },
            });
          } else if (["restart", "restore", "revoke", "move-to-latest"].includes(id)) {
            const enrollment = await tx.enrollment.findUnique({
              where: {
                userId_courseId: {
                  userId: target.id,
                  courseId: input.courseId,
                },
              },
            });
            if (!enrollment)
              throw new AppError(
                404,
                "This learner is not enrolled in the selected course.",
              );
            await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${enrollment.id}))`;
            if (id === "revoke")
              await tx.enrollment.update({
                where: { id: enrollment.id },
                data: { status: "REVOKED" },
              });
            else if (id === "restore")
              await tx.enrollment.update({
                where: { id: enrollment.id },
                data: { status: "ACTIVE", expiresAt: null },
              });
            else {
              const latest = await tx.enrollmentRun.findFirstOrThrow({
                where: { enrollmentId: enrollment.id },
                orderBy: { number: "desc" },
              });
              let revisionId = latest.revisionId;
              if (id === "move-to-latest") {
                const current = await tx.enrollment.findUniqueOrThrow({
                  where: { id: enrollment.id },
                  include: { course: true },
                });
                if (
                  current.status !== "ACTIVE" ||
                  (current.expiresAt && current.expiresAt <= new Date())
                )
                  throw new AppError(409, "Restore this learner’s course access before moving them.");
                const { status, publishedRevisionId } = current.course;
                if (status !== "PUBLISHED" || !publishedRevisionId)
                  throw new AppError(409, "This course has no available published revision.");
                if (publishedRevisionId === latest.revisionId)
                  throw new AppError(409, "The learner is already on the latest published revision.");
                revisionId = publishedRevisionId;
                await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${latest.id}))`;
              }
              await tx.enrollmentRun.create({
                data: {
                  enrollmentId: enrollment.id,
                  revisionId,
                  number: latest.number + 1,
                },
              });
            }
          } else throw new AppError(400, "Unknown management action.");
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: `ADMIN_${id.toUpperCase()}`,
              subjectId: target.id,
              targetId: ["restart", "restore", "revoke", "move-to-latest"].includes(id)
                ? input.courseId
                : target.id,
              detail: input.reason,
            },
          });
          return { ok: true };
        });
    } else if (
      area === "courses" &&
      !action &&
      ["POST", "PATCH"].includes(request.method)
    )
      result = await editCourse(user, id, body);
    else if (
      area === "courses" &&
      action === "enroll" &&
      request.method === "POST"
    )
      result = await enroll(user, id);
    else if (
      area === "courses" &&
      ["submit", "publish", "return", "archive"].includes(action) &&
      request.method === "POST"
    )
      result = await transitionCourse(user, id, action);
    else if (
      area === "runs" &&
      action === "complete" &&
      request.method === "POST"
    )
      result = await completeLesson(user, id, z.string().parse(body.itemId));
    else if (area === "runs" && action === "quiz" && request.method === "POST")
      result = await startQuiz(user, id, z.string().parse(body.itemId));
    else if (
      area === "runs" &&
      action === "retake" &&
      request.method === "POST"
    )
      result = await retake(user, id);
    else if (
      area === "attempts" &&
      ["save", "submit"].includes(action) &&
      request.method === "POST"
    )
      result = await answerQuiz(
        user,
        id,
        answersSchema.parse(body.answers),
        action === "submit",
      );
    else if (area === "applications" && !id && request.method === "POST") {
      const input = z
        .object({
          biography: z.string().min(30).max(3000),
          expertise: z.string().min(5).max(1000),
        })
        .parse(body);
      const existing = await db.instructorApplication.findUnique({
        where: { userId: user.id },
      });
      if (existing?.status === "APPROVED")
        throw new AppError(409, "You are already an instructor.");
      result = await db.$transaction(async (tx) => {
        const application = await tx.instructorApplication.upsert({
          where: { userId: user.id },
          create: { ...input, userId: user.id },
          update: { ...input, status: "PENDING" },
        });
        await recordActivity(tx, {
          actorId: user.id,
          action: "APPLICATION_SUBMITTED",
          targetId: application.id,
        });
        return application;
      });
    } else if (
      area === "applications" &&
      ["approve", "reject"].includes(action) &&
      request.method === "POST"
    ) {
      requireRole(user, "ADMIN");
      result = await db.$transaction(async (tx) => {
        const application = await tx.instructorApplication.update({
          where: { id },
          data: { status: action === "approve" ? "APPROVED" : "REJECTED" },
        });
        if (action === "approve") {
          const target = await tx.user.findUniqueOrThrow({
            where: { id: application.userId },
          });
          await tx.user.update({
            where: { id: target.id },
            data: { roles: [...new Set([...target.roles, "INSTRUCTOR"])] },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: `APPLICATION_${action.toUpperCase()}`,
            subjectId: application.userId,
            targetId: id,
          },
        });
        return { ok: true };
      });
    } else if (
      area === "enrollments" &&
      action === "revoke" &&
      request.method === "POST"
    ) {
      requireRole(user, "ADMIN");
      const reason = z.string().min(5).max(1000).parse(body.reason);
      result = await db.$transaction(async (tx) => {
        const enrollment = await tx.enrollment.update({
          where: { id },
          data: { status: "REVOKED" },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "ENROLLMENT_REVOKED",
            subjectId: enrollment.userId,
            targetId: id,
            detail: reason,
          },
        });
        return { ok: true };
      });
    } else if (
      area === "courses" &&
      action === "clone" &&
      request.method === "POST"
    ) {
      requireRole(user, "INSTRUCTOR");
      const course = await db.course.findUnique({
        where: { id },
        include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
      });
      if (
        !course ||
        (course.ownerId !== user.id && !user.roles.includes("ADMIN"))
      )
        throw new AppError(404, "Course not found.");
      result = await editCourse(user, undefined, {
        ...course.revisions[0],
        title: `${course.revisions[0].title} (copy)`,
        curriculum: parseCurriculum(course.revisions[0].curriculum),
      });
    } else throw new AppError(404, "Endpoint not found.");
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof LearnPressImportError)
      return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof AppError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    if (error instanceof ZodError)
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 },
      );
    if (error instanceof SyntaxError)
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    console.error(
      "API failure",
      error instanceof Error ? error.name : "Unknown",
    );
    return NextResponse.json(
      { error: "The request could not be completed. Please try again." },
      { status: 500 },
    );
  }
}
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
