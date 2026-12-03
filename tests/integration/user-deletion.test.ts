import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth";
import { db } from "../../src/server/db";
import { changeUserDeletion } from "../../src/server/user-deletion";

test("account deletion is reversible before purging user and owned-course records", async () => {
  const adminId = randomUUID();
  const userId = randomUUID();
  const email = `${userId}@theacademy.local`;
  const password = randomUUID();
  const signIn = () => auth.api.signInEmail({ body: { email, password } });
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
    "Use a local integration database.",
  );
  try {
    await db.user.createMany({
      data: [
        {
          id: adminId,
          email: `${adminId}@theacademy.local`,
          name: "Admin test",
          roles: ["ADMIN"],
        },
        { id: userId, email, name: "Deletion test", emailVerified: true },
      ],
    });
    await db.account.create({
      data: {
        id: randomUUID(),
        userId,
        accountId: userId,
        providerId: "credential",
        password: await hashPassword(password),
      },
    });
    const course = await db.course.create({
      data: { ownerId: userId, slug: userId },
    });
    const revision = await db.courseRevision.create({
      data: {
        courseId: course.id,
        version: 1,
        title: "Deletion fixture",
        summary: "",
        description: "",
        category: "Test",
        curriculum: [],
      },
    });
    await db.course.update({
      where: { id: course.id },
      data: { publishedRevisionId: revision.id },
    });
    const enrollment = await db.enrollment.create({
      data: { userId: adminId, courseId: course.id },
    });
    const run = await db.enrollmentRun.create({
      data: { enrollmentId: enrollment.id, revisionId: revision.id, number: 1 },
    });
    await db.lessonProgress.create({
      data: { runId: run.id, itemId: "lesson" },
    });
    const attempt = await db.quizAttempt.create({
      data: { runId: run.id, itemId: "quiz", number: 1 },
    });
    await db.auditLog.create({
      data: { actorId: adminId, targetId: attempt.id, action: "QUIZ_STARTED" },
    });
    await db.contentBankEntry.create({
      data: { ownerId: userId, title: "Fixture", type: "lesson", content: {} },
    });
    await db.courseCheckout.create({
      data: {
        userId: adminId,
        courseId: course.id,
        revisionId: revision.id,
        amountCents: 100,
        provider: "MOCK",
        expiresAt: new Date(),
      },
    });

    await assert.rejects(changeUserDeletion(userId, adminId, "soft-delete"), {
      status: 403,
    });
    await assert.rejects(changeUserDeletion(adminId, adminId, "soft-delete"), {
      status: 409,
    });
    await assert.rejects(
      changeUserDeletion(adminId, userId, "delete-permanently"),
      { status: 409 },
    );
    await signIn();
    assert.equal(await db.session.count({ where: { userId } }), 1);
    await changeUserDeletion(adminId, userId, "soft-delete");
    await assert.rejects(signIn(), { status: "FORBIDDEN" });
    assert.equal(await db.session.count({ where: { userId } }), 0);
    assert.equal(await db.enrollmentRun.count({ where: { id: run.id } }), 1);
    await changeUserDeletion(adminId, userId, "restore");
    await signIn();
    await changeUserDeletion(adminId, userId, "soft-delete");
    await changeUserDeletion(adminId, userId, "delete-permanently");

    assert.equal(await db.user.count({ where: { id: userId } }), 0);
    assert.equal(await db.user.count({ where: { id: adminId } }), 1);
    assert.equal(await db.account.count({ where: { userId } }), 0);
    assert.equal(await db.course.count({ where: { id: course.id } }), 0);
    assert.equal(
      await db.enrollment.count({ where: { id: enrollment.id } }),
      0,
    );
    assert.equal(await db.enrollmentRun.count({ where: { id: run.id } }), 0);
    assert.equal(
      await db.lessonProgress.count({ where: { runId: run.id } }),
      0,
    );
    assert.equal(await db.quizAttempt.count({ where: { runId: run.id } }), 0);
    assert.equal(
      await db.courseCheckout.count({ where: { courseId: course.id } }),
      0,
    );
    assert.equal(
      await db.contentBankEntry.count({ where: { ownerId: userId } }),
      0,
    );
    assert.equal(
      await db.auditLog.count({ where: { targetId: attempt.id } }),
      0,
    );
  } finally {
    await db.auditLog.deleteMany({
      where: { actorId: { in: [adminId, userId] } },
    });
    await db.user.deleteMany({ where: { id: { in: [adminId, userId] } } });
    await db.$disconnect();
  }
});
