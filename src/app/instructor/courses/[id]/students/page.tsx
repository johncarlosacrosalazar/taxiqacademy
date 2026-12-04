import { notFound } from "next/navigation";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { PageHeading, Empty } from "@/components/ui";
import { summarizeLearning } from "@/lib/learning-report";
export default async function Students({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await pageUser("INSTRUCTOR");
  const { id } = await params;
  const course = await db.course.findUnique({
    where: { id },
    include: {
      revisions: { orderBy: { version: "desc" }, take: 1 },
      enrollments: {
        include: {
          user: { select: { name: true, email: true } },
          runs: {
            orderBy: { number: "desc" },
            take: 1,
            include: { progress: true, revision: true, attempts: true },
          },
        },
      },
    },
  });
  if (!course || (course.ownerId !== user.id && !user.roles.includes("ADMIN")))
    notFound();
  return (
    <div className="container section">
      <PageHeading
        eyebrow="STUDENT PROGRESS"
        title={course.revisions[0].title}
        description="Progress and final grades for each learner’s latest course run. Grades follow the course assessment rule using the best submitted quiz scores."
      />
      {course.enrollments.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Access</th>
                <th>Progress</th>
                <th>Final grade</th>
                <th>Course outcome</th>
                <th>Completed on</th>
              </tr>
            </thead>
            <tbody>
              {course.enrollments.map((e) => {
                const run = e.runs[0];
                if (!run) return null;
                const report = summarizeLearning(run);
                return (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.user.name}</strong>
                      <small>{e.user.email}</small>
                    </td>
                    <td>
                      {e.status}
                      {e.expiresAt && (
                        <small>
                          {" "}
                          · until {e.expiresAt.toLocaleDateString("en-PH")}
                        </small>
                      )}
                    </td>
                    <td>
                      <strong>{report.percent}%</strong>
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
                    </td>
                    <td>{report.gradeLabel}</td>
                    <td>
                      <span className="tag sage">{report.status}</span>
                    </td>
                    <td>
                      {run.completedAt?.toLocaleDateString("en-PH", {
                        timeZone: "Asia/Manila",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      }) ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="Room for new beginnings."
          description="Students will appear here when they enroll."
        />
      )}
    </div>
  );
}
