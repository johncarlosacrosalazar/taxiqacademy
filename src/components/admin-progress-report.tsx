import Link from "next/link";
import {
  Search,
  ArrowLeft,
  ArrowUpRight,
  CircleCheck,
  Circle,
  RefreshCw,
} from "lucide-react";
import { db } from "@/server/db";
import { pageUser } from "@/server/access";
import { Empty } from "./ui";
import { summarizeLearning } from "@/lib/learning-report";
import type { Prisma } from "@/generated/prisma/client";

export type ProgressFilters = {
  q?: string;
  courseId?: string;
  userId?: string;
  result?: string;
  page?: string;
  run?: string;
};
const include = {
  revision: {
    select: {
      title: true,
      version: true,
      curriculum: true,
      evaluation: true,
      passPercent: true,
      settings: true,
    },
  },
  progress: { select: { itemId: true, completedAt: true } },
  attempts: {
    select: {
      itemId: true,
      score: true,
      passed: true,
      startedAt: true,
      submittedAt: true,
    },
  },
  enrollment: {
    include: {
      user: { select: { id: true, name: true, email: true } },
      runs: {
        select: { number: true },
        orderBy: { number: "desc" as const },
        take: 1,
      },
    },
  },
} satisfies Prisma.EnrollmentRunInclude;
const date = (value: Date | null) =>
  value
    ? value.toLocaleDateString("en-PH", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";
const access = (e: { status: string; expiresAt: Date | null }) =>
  e.status !== "ACTIVE"
    ? "Revoked"
    : e.expiresAt && e.expiresAt <= new Date()
      ? "Expired"
      : "Active";
function reportUrl(filters: ProgressFilters, updates: ProgressFilters = {}) {
  const params = new URLSearchParams({ tab: "progress" });
  for (const [key, value] of Object.entries({ ...filters, ...updates }))
    if (value) params.set(key, value);
  return `/admin?${params}`;
}

export async function AdminProgressReport({
  filters,
}: {
  filters: ProgressFilters;
}) {
  await pageUser("ADMIN");
  if (filters.run) {
    const run = await db.enrollmentRun.findUnique({
      where: { id: filters.run },
      include,
    });
    if (!run)
      return (
        <Empty
          title="Learning record not found"
          description="Choose a course run from the progress report."
          href="/admin?tab=progress"
          label="View progress report"
        />
      );
    const report = summarizeLearning(run);
    const learner = run.enrollment.user;
    const history = await db.enrollmentRun.findMany({
      where: { enrollmentId: run.enrollmentId },
      orderBy: { number: "desc" },
      select: { id: true, number: true, completedAt: true },
    });
    return (
      <>
        <Link
          className="back-link"
          href={reportUrl(filters, { run: undefined })}
        >
          <ArrowLeft size={15} />
          Back to progress report
        </Link>
        <section className="panel progress-detail">
          <div className="progress-detail-heading">
            <div>
              <p className="eyebrow">
                {learner.name} · COURSE RUN {run.number}
              </p>
              <h2>{run.revision.title}</h2>
              <p className="small muted">
                {learner.email} · Revision {run.revision.version} · Access:{" "}
                {access(run.enrollment)}
              </p>
            </div>
            <span
              className={`learning-status ${report.completed ? "is-complete" : ""}`}
            >
              {report.completed && <CircleCheck size={15} />} {report.status}
            </span>
          </div>
          <div className="progress-detail-stats">
            <div>
              <span>Progress</span>
              <strong>{report.percent}%</strong>
              <small>
                {report.completed && report.done < report.total
                  ? "Passing rule met"
                  : `${report.done} / ${report.total} tracked activities`}
              </small>
            </div>
            <div>
              <span>Final grade</span>
              <strong>{report.gradeLabel}</strong>
              {!report.completed && report.currentGrade !== null && (
                <small>Current quiz average: {report.currentGrade}%</small>
              )}
            </div>
            <div>
              <span>Completed on</span>
              <strong>{date(run.completedAt)}</strong>
              <small>Started {date(run.createdAt)}</small>
            </div>
          </div>
          <p className="progress-method">
            <strong>Passing rule:</strong> {report.assessment}.{" "}
            {report.graded
              ? "The grade uses the best scores of quizzes included in the passing rule, weighted by question points. Final-quiz courses use only the selected quiz. Completed grades reflect results at the completion time."
              : "This course has no graded requirement; completion does not imply a numeric grade."}
          </p>
        </section>
        <section className="panel">
          <h2>Lesson progress</h2>
          {report.lessons.length ? (
            report.lessons.map((l) => (
              <div className="progress-activity" key={l.id}>
                <span>
                  {l.completed ? (
                    <CircleCheck size={18} />
                  ) : (
                    <Circle size={18} />
                  )}
                  <span>
                    {l.title}
                    <small>{l.required ? "Required" : "Optional"}</small>
                  </span>
                </span>
                <span className="small muted">
                  {l.completed ? "Completed" : "Not completed"}
                </span>
              </div>
            ))
          ) : (
            <p className="small muted">
              There are no lessons in this course revision.
            </p>
          )}
        </section>
        <section className="panel">
          <h2>Quiz results</h2>
          {report.quizzes.length ? (
            <div className="table-wrap">
              <table>
                <caption className="sr-only">
                  Quiz scores for {learner.name}
                </caption>
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Attempts submitted</th>
                    <th>Best score</th>
                    <th>Passing score</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {report.quizzes.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <strong>{q.title}</strong>
                        <small>
                          {q.required ? "Required" : "Optional"} · {q.weight}{" "}
                          points
                        </small>
                      </td>
                      <td>{q.attempts}</td>
                      <td>
                        {q.bestScore === null
                          ? "Not attempted"
                          : `${q.bestScore}%`}
                      </td>
                      <td>{q.passPercent}%</td>
                      <td>
                        {q.passed
                          ? "Passed"
                          : q.bestScore === null
                            ? "Not started"
                            : "Not passed"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="small muted">No quizzes in this course revision.</p>
          )}
          {report.completed && (
            <p className="small muted">
              Results shown are those recorded by the course completion time.
            </p>
          )}
        </section>
        <section className="panel">
          <h2>Course run history</h2>
          <p className="small muted">
            Each retake keeps its own progress and grade.
          </p>
          <div className="progress-history">
            {history.map((h) => (
              <Link
                key={h.id}
                href={reportUrl(filters, { run: h.id })}
                aria-current={h.id === run.id ? "page" : undefined}
              >
                <RefreshCw size={15} />
                Run {h.number}
                <span>{h.completedAt ? "Completed" : "Not completed"}</span>
                <ArrowUpRight size={14} />
              </Link>
            ))}
          </div>
        </section>
      </>
    );
  }

  const q = (filters.q ?? "").trim().slice(0, 200);
  const where: Prisma.EnrollmentRunWhereInput = {
    enrollment: {
      ...(filters.userId ? { userId: filters.userId } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(q
        ? {
            user: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    },
    ...(filters.result === "completed"
      ? { completedAt: { not: null } }
      : filters.result === "incomplete"
        ? { completedAt: null }
        : {}),
  };
  const [total, courseOptions, selectedUser] = await Promise.all([
    db.enrollmentRun.count({ where }),
    db.course.findMany({
      where: { enrollments: { some: {} } },
      select: {
        id: true,
        slug: true,
        revisions: {
          orderBy: { version: "desc" },
          take: 1,
          select: { title: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    filters.userId
      ? db.user.findUnique({
          where: { id: filters.userId },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20));
  const page = Math.min(
    pages,
    Math.max(1, Math.floor(Number(filters.page) || 1)),
  );
  const rows = await db.enrollmentRun.findMany({
    where,
    include,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20,
    take: 20,
  });
  return (
    <>
      <form className="progress-filters" action="/admin">
        <input type="hidden" name="tab" value="progress" />
        {filters.userId && (
          <input type="hidden" name="userId" value={filters.userId} />
        )}
        <label>
          <span>Learner name or email</span>
          <div className="progress-search">
            <Search size={16} aria-hidden="true" />
            <input name="q" defaultValue={q} placeholder="Find a learner…" />
          </div>
        </label>
        <label>
          <span>Course</span>
          <select name="courseId" defaultValue={filters.courseId ?? ""}>
            <option value="">All courses</option>
            {courseOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.revisions[0]?.title ?? c.slug}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Completion</span>
          <select name="result" defaultValue={filters.result ?? ""}>
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="incomplete">Not completed</option>
          </select>
        </label>
        <button className="button small-button">Apply filters</button>
        <Link className="text-link" href="/admin?tab=progress">
          Clear
        </Link>
      </form>
      <div className="admin-list-heading">
        <h2>
          {selectedUser ? `${selectedUser.name}’s courses` : "Learner progress"}
        </h2>
        <span>
          {total} course run{total !== 1 ? "s" : ""}
        </span>
      </div>
      <p className="progress-method">
        Each row is a separate course run. Final grades appear after completion;
        earlier runs remain available when a learner retakes a course.
      </p>
      {rows.length ? (
        <div className="table-wrap">
          <table className="progress-report-table">
            <caption className="sr-only">
              Learner course progress, completion, and final grades
            </caption>
            <thead>
              <tr>
                <th>Learner</th>
                <th>Course</th>
                <th>Progress</th>
                <th>Status</th>
                <th>Final grade</th>
                <th>Completed on</th>
                <th>
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((run) => {
                const report = summarizeLearning(run);
                const isLatest = run.number === run.enrollment.runs[0]?.number;
                return (
                  <tr key={run.id}>
                    <td>
                      <strong>{run.enrollment.user.name}</strong>
                      <small>{run.enrollment.user.email}</small>
                    </td>
                    <td>
                      <strong>{run.revision.title}</strong>
                      <small>
                        Run {run.number} · {isLatest ? "Latest" : "Previous"} ·{" "}
                        {access(run.enrollment)} access
                      </small>
                    </td>
                    <td>
                      <div className="report-progress">
                        <span>{report.percent}%</span>
                        <progress
                          max={100}
                          value={report.percent}
                          aria-label={`${run.enrollment.user.name}: ${run.revision.title} progress`}
                        />
                        <small>
                          {report.lessonCount}/{report.lessonTotal} lessons
                          {report.quizTotal > 0 && (
                            <>
                              {" "}
                              · {report.quizProgressCount}/{report.quizTotal}{" "}
                              quizzes {report.quizProgressLabel}
                            </>
                          )}
                        </small>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`learning-status ${report.completed ? "is-complete" : ""}`}
                      >
                        {report.status}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          report.finalGrade !== null
                            ? "final-grade"
                            : "small muted"
                        }
                      >
                        {report.gradeLabel}
                      </span>
                    </td>
                    <td className="small">{date(run.completedAt)}</td>
                    <td>
                      <Link
                        className="outline-button small-button"
                        href={reportUrl(filters, { run: run.id })}
                        aria-label={`View ${run.enrollment.user.name}'s ${run.revision.title} run ${run.number}`}
                      >
                        Details <ArrowUpRight size={13} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="No learning records found"
          description="Try different filters, or enroll a learner in a course to begin tracking progress."
        />
      )}
      {pages > 1 && (
        <div className="pagination">
          <span className="small muted">
            Page {page} of {pages}
          </span>
          {page > 1 && (
            <Link
              className="outline-button small-button"
              href={reportUrl(filters, { page: String(page - 1) })}
            >
              Previous
            </Link>
          )}
          {page < pages && (
            <Link
              className="outline-button small-button"
              href={reportUrl(filters, { page: String(page + 1) })}
            >
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
