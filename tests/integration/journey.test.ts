import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { authFetch } from "./http";
const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
if (
  !["localhost", "127.0.0.1"].includes(new URL(base).hostname) ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL!).hostname,
  )
)
  throw new Error(
    "Integration tests only run against local development services.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const password = JSON.parse(
  readFileSync(".local/demo-accounts.json", "utf8"),
).password;
async function login(email: string) {
  const res = await authFetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(
    res.status,
    200,
    `Login failed for ${email}: ${await res.clone().text()}`,
  );
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}
async function request(
  path: string,
  cookie: string,
  body: unknown = {},
  method = "POST",
  origin = base,
) {
  const res = await fetch(`${base}/api/v1/${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Cookie: cookie,
    },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}
const curriculum = [
  {
    id: "lesson",
    title: "A test lesson",
    section: "Start",
    type: "LESSON",
    content: "Private course content",
    preview: false,
    required: true,
    minutes: 5,
  },
  {
    id: "quiz",
    title: "Knowledge check",
    section: "Finish",
    type: "QUIZ",
    content: "Answer accurately",
    required: true,
    minutes: 5,
    attemptLimit: 2,
    timeLimit: 1,
    passPercent: 100,
    feedback: "AFTER_LAST",
    questions: [
      {
        id: "q1",
        prompt: "Choose the correct token",
        type: "SINGLE",
        options: ["correct-token", "wrong-token"],
        answers: ["correct-token"],
        points: 1,
        explanation: "secret-explanation-marker",
      },
    ],
  },
];
const input = {
  title: `Integration fixture ${randomUUID()}`,
  summary: "A private test of the complete learning journey.",
  description: "Test fixture",
  category: "Development",
  level: "Beginner",
  color: "sage",
  duration: "10 minutes",
  outcomes: ["Validate learning"],
  curriculum,
  accessDays: 7,
  capacity: 1,
  retakeLimit: 1,
  evaluation: "ALL_REQUIRED",
  passPercent: 70,
  settings: {
    certificate: {
      issuer: "Integration Certificate Issuer",
      providerNumber: "TEST-PROVIDER",
      programNumber: "TEST-PROGRAM",
      creditHours: 2,
    },
  },
};
test("role-separated authoring, publishing, enrollment, quiz grading and course revision journey", async (t) => {
  const student = await login("student@theacademy.local"),
    instructor = await login("instructor@theacademy.local"),
    admin = await login("admin@theacademy.local");
  let courseId = "";
  let libraryId = "";
  try {
    await t.test(
      "students cannot author and cross-origin writes are blocked",
      async () => {
        assert.equal((await request("courses", student, input)).status, 403);
        assert.equal(
          (
            await request(
              "courses",
              instructor,
              input,
              "POST",
              "https://untrusted.example",
            )
          ).status,
          403,
        );
      },
    );
    const created = await request("courses", instructor, input);
    assert.equal(created.status, 200, JSON.stringify(created.data));
    courseId = created.data.id;
    await t.test(
      "drafts are hidden and only administrators can publish",
      async () => {
        const hidden = await fetch(`${base}/courses/${created.data.slug}`);
        assert.ok((await hidden.text()).includes("That page isn"));
        assert.equal(
          (await request(`courses/${courseId}/enroll`, student)).status,
          404,
        );
        assert.equal(
          (await request(`courses/${courseId}/submit`, instructor)).status,
          200,
        );
        assert.equal(
          (await request(`courses/${courseId}/publish`, instructor)).status,
          403,
        );
        assert.equal(
          (await request(`courses/${courseId}/publish`, admin)).status,
          200,
        );
      },
    );
    let runId = "";
    await t.test(
      "concurrent duplicate enrollment is idempotent and capacity is enforced",
      async () => {
        const results = await Promise.all([
          request(`courses/${courseId}/enroll`, student),
          request(`courses/${courseId}/enroll`, student),
        ]);
        assert.equal(results[0].status, 200);
        assert.equal(results[1].status, 200);
        assert.equal(results[0].data.runId, results[1].data.runId);
        runId = results[0].data.runId;
        assert.equal(
          (await request(`courses/${courseId}/enroll`, instructor)).status,
          409,
        );
      },
    );
    await t.test(
      "learning is private and active quiz payloads omit explanations",
      async () => {
        const anonymous = await fetch(`${base}/learn/${runId}`, {
          redirect: "manual",
        });
        const anonymousHtml = await anonymous.text();
        assert.ok(
          anonymous.status === 307 || anonymousHtml.includes("NEXT_REDIRECT"),
        );
        assert.ok(!anonymousHtml.includes("Private course content"));
        const page = await fetch(`${base}/learn/${runId}?item=quiz`, {
          headers: { Cookie: student },
        });
        const html = await page.text();
        assert.equal(page.status, 200);
        assert.ok(!html.includes("secret-explanation-marker"));
        assert.equal(
          (
            await request(`runs/${runId}/complete`, instructor, {
              itemId: "lesson",
            })
          ).status,
          404,
        );
      },
    );
    await t.test(
      "server grades answers, rejects score spoofing and preserves submissions",
      async () => {
        const attempt = (
          await request(`runs/${runId}/quiz`, student, { itemId: "quiz" })
        ).data;
        assert.ok(attempt.id);
        const result = await request(`attempts/${attempt.id}/submit`, student, {
          answers: { q1: ["wrong-token"] },
          score: 100,
        });
        assert.equal(result.data.score, 0);
        assert.equal(
          (
            await request(`attempts/${attempt.id}/submit`, student, {
              answers: { q1: ["correct-token"] },
            })
          ).data.score,
          0,
        );
        const second = (
          await request(`runs/${runId}/quiz`, student, { itemId: "quiz" })
        ).data;
        assert.equal(
          (
            await request(`attempts/${second.id}/submit`, student, {
              answers: { q1: ["correct-token"] },
            })
          ).data.score,
          100,
        );
        assert.ok(
          !(await db.enrollmentRun.findUniqueOrThrow({ where: { id: runId } }))
            .completedAt,
        );
        const complete = await request(`runs/${runId}/complete`, student, {
          itemId: "lesson",
        });
        assert.equal(complete.data.completed, true);
        const events = await db.auditLog.findMany({
          where: {
            actorId: "demo-student",
            targetId: { in: [courseId!, runId, attempt.id, second.id] },
          },
        });
        for (const action of [
          "COURSE_ENROLLED",
          "LESSON_COMPLETED",
          "COURSE_COMPLETED",
        ]) {
          assert.equal(
            events.filter((event) => event.action === action).length,
            1,
            action,
          );
        }
        assert.equal(
          events.filter((event) => event.action === "QUIZ_STARTED").length,
          2,
        );
        assert.equal(
          events.filter((event) => event.action === "QUIZ_SUBMITTED").length,
          2,
        );
        const activity = await fetch(
          base + "/admin?tab=activity&account=student%40theacademy.local",
          {
            headers: { Cookie: admin },
          },
        );
        assert.equal(activity.status, 200);
        assert.match(await activity.text(), /Lesson completed/);
        const certificateUrl = `${base}/certificates/${runId}`;
        const certificate = await fetch(certificateUrl, {
          headers: { Cookie: student },
        });
        assert.equal(certificate.status, 200);
        assert.match(await certificate.text(), /TEST-PROGRAM/);
        const otherAccount = await fetch(certificateUrl, {
          headers: { Cookie: instructor },
        });
        const denied = await otherAccount.text();
        assert.match(denied, /NEXT_HTTP_ERROR_FALLBACK;404/);
        assert.doesNotMatch(denied, /TEST-PROGRAM/);
        const again = await request(`runs/${runId}/quiz`, student, {
          itemId: "quiz",
        });
        assert.ok(again.data.error);
      },
    );
    await t.test(
      "admin and owner reports show completed grades without disclosing answer keys",
      async () => {
        const response = await fetch(
          `${base}/admin?tab=progress&run=${runId}`,
          {
            headers: { Cookie: admin },
          },
        );
        const html = await response.text();
        assert.equal(response.status, 200);
        assert.ok(html.includes(input.title));
        assert.ok(html.includes("<strong>100%</strong>"));
        assert.ok(html.includes("Course run history"));
        assert.ok(!html.includes("secret-explanation-marker"));
        assert.ok(!html.includes("correct-token"));
        const owner = await fetch(
          `${base}/instructor/courses/${courseId}/students`,
          {
            headers: { Cookie: instructor },
          },
        );
        const ownerHtml = await owner.text();
        assert.equal(owner.status, 200);
        assert.ok(ownerHtml.includes("<td>100%</td>"));
        assert.ok(ownerHtml.includes("Completed on"));
        for (const cookie of [student, instructor, ""]) {
          const denied = await fetch(
            `${base}/admin?tab=progress&run=${runId}`,
            {
              headers: { Cookie: cookie },
              redirect: "manual",
            },
          );
          const deniedHtml = await denied.text();
          assert.ok(
            denied.status === 307 || deniedHtml.includes("NEXT_REDIRECT"),
          );
          assert.ok(!deniedHtml.includes(input.title));
          assert.ok(!deniedHtml.includes("Course run history"));
        }
      },
    );
    await t.test(
      "retakes preserve history and new revisions do not alter existing runs",
      async () => {
        const before = await db.enrollmentRun.findUniqueOrThrow({
          where: { id: runId },
        });
        const next = await request(`runs/${runId}/retake`, student);
        assert.ok(next.data.runId !== runId);
        assert.equal(await db.lessonProgress.count({ where: { runId } }), 1);
        assert.equal(
          await db.lessonProgress.count({ where: { runId: next.data.runId } }),
          0,
        );
        assert.equal(
          (
            await request(
              `courses/${courseId}`,
              instructor,
              { ...input, title: "An updated immutable revision" },
              "PATCH",
            )
          ).status,
          200,
        );
        await request(`courses/${courseId}/submit`, instructor);
        await request(`courses/${courseId}/publish`, admin);
        const after = await db.enrollmentRun.findUniqueOrThrow({
          where: { id: next.data.runId },
        });
        assert.equal(after.revisionId, before.revisionId);
        const current = await db.course.findUniqueOrThrow({
          where: { id: courseId },
        });
        assert.notEqual(current.publishedRevisionId, before.revisionId);
        const fresh = await fetch(
          `${base}/admin?tab=progress&run=${next.data.runId}`,
          {
            headers: { Cookie: admin },
          },
        );
        const freshHtml = (await fresh.text()).replace(/<!--.*?-->/gs, "");
        assert.equal(fresh.status, 200);
        assert.ok(freshHtml.includes("<strong>0%</strong>"));
        assert.ok(freshHtml.includes("<strong>Pending completion</strong>"));
        assert.ok(freshHtml.includes(input.title));
        const filtered = await fetch(
          `${base}/admin?tab=progress&courseId=${courseId}&userId=demo-student&result=completed`,
          {
            headers: { Cookie: admin },
          },
        );
        const filteredHtml = await filtered.text();
        assert.equal(filtered.status, 200);
        assert.ok(filteredHtml.includes(`run=${runId}`));
        assert.ok(!filteredHtml.includes(`run=${next.data.runId}`));
        assert.ok(filteredHtml.includes('class="final-grade">100%</span>'));
        const unmatched = await fetch(
          `${base}/admin?tab=progress&courseId=${courseId}&q=nonexistent-learner`,
          {
            headers: { Cookie: admin },
          },
        );
        assert.ok(
          (await unmatched.text()).includes("No learning records found"),
        );
      },
    );
    await t.test("expired access blocks progress writes", async () => {
      const enrollment = await db.enrollment.findUniqueOrThrow({
        where: { userId_courseId: { userId: "demo-student", courseId } },
      });
      await db.enrollment.update({
        where: { id: enrollment.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      assert.equal(
        (await request(`runs/${runId}/complete`, student, { itemId: "lesson" }))
          .status,
        403,
      );
    });
    await t.test("content libraries are private to their author", async () => {
      const saved = await request("library", instructor, curriculum[0]);
      assert.equal(saved.status, 200, JSON.stringify(saved.data));
      libraryId = saved.data.id;
      const own = await request("library", instructor, {}, "GET");
      assert.ok(
        own.data.some((entry: { id: string }) => entry.id === libraryId),
      );
      assert.equal((await request("library", student, {}, "GET")).status, 403);
      const other = await request("library", admin, {}, "GET");
      assert.ok(
        !other.data.some((entry: { id: string }) => entry.id === libraryId),
      );
    });
    await t.test(
      "administrator recovery preserves history and requires admin access",
      async () => {
        const body = {
          email: "student@theacademy.local",
          courseId,
          reason: "Integration test recovery",
        };
        assert.equal(
          (await request("management/restore", instructor, body)).status,
          403,
        );
        assert.equal(
          (await request("management/restore", admin, body)).status,
          200,
        );
        assert.equal(
          (
            await request(`runs/${runId}/complete`, student, {
              itemId: "lesson",
            })
          ).status,
          409,
        );
        const activeRun = await db.enrollmentRun.findFirstOrThrow({
          where: { enrollment: { courseId } },
          orderBy: { number: "desc" },
        });
        assert.equal(
          (
            await request(`runs/${activeRun.id}/complete`, student, {
              itemId: "lesson",
            })
          ).status,
          200,
        );
        const before = await db.enrollmentRun.count({
          where: { enrollment: { courseId } },
        });
        assert.equal(
          (await request("management/restart", admin, body)).status,
          200,
        );
        assert.equal(
          await db.enrollmentRun.count({ where: { enrollment: { courseId } } }),
          before + 1,
        );
      },
    );
    await t.test(
      "all role dashboards render without application errors",
      async () => {
        for (const [path, cookie] of [
          ["/", student],
          ["/courses", student],
          ["/dashboard", student],
          ["/settings", student],
          ["/instructor", instructor],
          [`/instructor/courses/${courseId}/edit`, instructor],
          [`/instructor/courses/${courseId}/students`, instructor],
          ["/admin?tab=enrollments", admin],
        ] as const) {
          const response = await fetch(base + path, {
            headers: { Cookie: cookie },
          });
          assert.equal(response.status, 200, path);
          const html = await response.text();
          assert.ok(!html.includes("A pause in the journey."), path);
          assert.ok(!html.includes("Internal Server Error"), path);
        }
      },
    );
    await t.test(
      "course settings persist through publishing and enforce enrollment and final assessment",
      async () => {
        const settings = {
          language: "Filipino",
          tags: ["Integration settings"],
          featured: true,
          enrollmentOpen: false,
          sequentialRelease: false,
          finalQuizId: "quiz",
          information: {
            fieldOfStudy: "Federal Tax Law Topics",
            downloadableMaterials: "PDF",
            openBook: false,
            ceReporting: "Every Wednesday",
          },
          certificate: {
            ...input.settings.certificate,
            background: {
              image:
                "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2XcAAAAASUVORK5CYII=",
              name: { x: 50, y: 45, size: 4 },
              date: { x: 50, y: 70, size: 2 },
            },
          },
          faqs: [
            {
              question: "Do I need experience?",
              answer: "No experience needed for this fixture.",
            },
          ],
        };
        const updated = {
          ...input,
          capacity: null,
          evaluation: "FINAL_QUIZ",
          passPercent: 90,
          settings,
        };
        const invalid = await request(
          `courses/${courseId}`,
          instructor,
          {
            ...updated,
            settings: { ...settings, finalQuizId: "missing-quiz" },
          },
          "PATCH",
        );
        assert.equal(invalid.status, 400);
        assert.equal(
          (await request(`courses/${courseId}`, instructor, updated, "PATCH"))
            .status,
          200,
        );
        assert.equal(
          (await request(`courses/${courseId}/submit`, instructor)).status,
          200,
        );
        assert.equal(
          (await request(`courses/${courseId}/publish`, admin)).status,
          200,
        );
        const saved = await db.course.findUniqueOrThrow({
          where: { id: courseId },
          include: { publishedRevision: true },
        });
        assert.deepEqual(saved.publishedRevision?.settings, {
          ...settings,
          priceCents: 0,
        });
        assert.equal(
          (await request(`courses/${courseId}/enroll`, instructor)).status,
          409,
        );
        assert.equal(
          (await request(`courses/${courseId}/enroll`, student)).status,
          200,
        );
        const publicPage = await fetch(`${base}/courses/${created.data.slug}`);
        const publicHtml = await publicPage.text();
        assert.equal(publicPage.status, 200);
        for (const [label, value] of [
          ["Field of Study", "Federal Tax Law Topics"],
          ["Downloadable Materials", "PDF"],
          ["Open Book", "No"],
          ["CE Reporting", "Every Wednesday"],
          ["Final Exam Passing Score", "90%"],
        ]) {
          assert.ok(
            publicHtml.includes(
              '<th scope="row">' + label + "</th><td>" + value + "</td>",
            ),
            label,
          );
        }
        for (const text of [
          "Filipino",
          "Do I need experience?",
          "No experience needed for this fixture.",
          "Featured",
          "Integration settings",
          "Enrollment is currently closed",
        ])
          assert.ok(publicHtml.includes(text), text);
        const editor = await fetch(
          `${base}/instructor/courses/${courseId}/edit`,
          { headers: { Cookie: instructor } },
        );
        const editorHtml = await editor.text();
        assert.equal(editor.status, 200);
        const courseInformationRows = (html: string) =>
          html.match(
            /<table class="course-information"[^>]*><tbody>(.*?)<\/tbody><\/table>/s,
          )?.[1];
        const publishedRows = courseInformationRows(publicHtml);
        assert.ok(publishedRows);
        assert.equal(courseInformationRows(editorHtml), publishedRows);
        for (const text of [
          "Course editor sections",
          "Save &amp; submit",
          "Frequently asked questions",
          "Final assessment quiz",
        ])
          assert.ok(editorHtml.includes(text), text);
        const mockCheckout = process.env.PAYMENTS_MODE === "mock";
        assert.equal(
          (
            await request(
              `courses/${courseId}`,
              instructor,
              {
                ...updated,
                settings: {
                  ...settings,
                  enrollmentOpen: true,
                  priceCents: mockCheckout ? 2500 : 0,
                },
              },
              "PATCH",
            )
          ).status,
          200,
        );
        await request(`courses/${courseId}/submit`, instructor);
        await request(`courses/${courseId}/publish`, admin);
        const enrollment = mockCheckout
          ? await request("courses/" + courseId + "/checkout", admin, {
              simulate: true,
            })
          : await request("courses/" + courseId + "/enroll", admin);
        assert.equal(enrollment.status, 200);
        const finalRunId = enrollment.data.runId;
        if (mockCheckout) {
          const order = await db.courseCheckout.findFirstOrThrow({
            where: { runId: finalRunId },
          });
          const events = await db.auditLog.findMany({
            where: { targetId: order.id, actorId: "demo-admin" },
          });
          assert.deepEqual(events.map((event) => event.action).sort(), [
            "CHECKOUT_PAID",
            "CHECKOUT_STARTED",
          ]);
        }
        const finalAttempt = await request(`runs/${finalRunId}/quiz`, admin, {
          itemId: "quiz",
        });
        assert.equal(finalAttempt.status, 200);
        const submission = await request(
          `attempts/${finalAttempt.data.id}/submit`,
          admin,
          { answers: { q1: ["correct-token"] } },
        );
        assert.equal(submission.status, 200);
        const finalRun = await db.enrollmentRun.findUniqueOrThrow({
          where: { id: finalRunId },
          include: { progress: true },
        });
        assert.ok(finalRun.completedAt);
        const artwork = await fetch(`${base}/certificates/${finalRunId}`, {
          headers: { Cookie: admin },
        });
        assert.equal(artwork.status, 200);
        const html = await artwork.text();
        assert.match(html, /Course certificate artwork/);
        assert.match(html, /top:45%/);
        assert.equal(
          finalRun.progress.length,
          0,
          "Final quiz completes the course without required lesson completion",
        );
        const report = await fetch(
          `${base}/admin?tab=progress&run=${finalRunId}`,
          { headers: { Cookie: admin } },
        );
        const reportHtml = await report.text();
        assert.equal(report.status, 200);
        assert.ok(reportHtml.includes("<strong>100%</strong>"));
        assert.ok(reportHtml.includes("on the selected final quiz"));
      },
    );
  } finally {
    if (libraryId) {
      await db.auditLog.deleteMany({ where: { targetId: libraryId } });
      await db.contentBankEntry.delete({ where: { id: libraryId } });
    }
    if (courseId) {
      await db.$transaction(async (tx) => {
        const enrollmentIds = (
          await tx.enrollment.findMany({
            where: { courseId },
            select: { id: true },
          })
        ).map((x) => x.id);
        const runIds = (
          await tx.enrollmentRun.findMany({
            where: { enrollmentId: { in: enrollmentIds } },
            select: { id: true },
          })
        ).map((x) => x.id);
        const attempts = await tx.quizAttempt.findMany({
          where: { runId: { in: runIds } },
          select: { id: true },
        });
        await tx.auditLog.deleteMany({
          where: {
            targetId: {
              in: [
                courseId,
                ...enrollmentIds,
                ...runIds,
                ...attempts.map((attempt) => attempt.id),
              ],
            },
          },
        });
        await tx.quizAttempt.deleteMany({ where: { runId: { in: runIds } } });
        await tx.lessonProgress.deleteMany({
          where: { runId: { in: runIds } },
        });
        await tx.enrollmentRun.deleteMany({ where: { id: { in: runIds } } });
        await tx.enrollment.deleteMany({
          where: { id: { in: enrollmentIds } },
        });
        await tx.course.update({
          where: { id: courseId },
          data: { publishedRevisionId: null },
        });
        const orders = await tx.courseCheckout.findMany({
          where: { courseId },
          select: { id: true },
        });
        await tx.auditLog.deleteMany({
          where: { targetId: { in: orders.map((order) => order.id) } },
        });
        await tx.courseCheckout.deleteMany({ where: { courseId } });
        await tx.courseRevision.deleteMany({ where: { courseId } });
        await tx.course.delete({ where: { id: courseId } });
      });
    }
    await db.$disconnect();
  }
});
