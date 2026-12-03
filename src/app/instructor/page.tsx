import Link from "next/link";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { PageHeading, Empty, ViewCourseArrow } from "@/components/ui";
import { ActionButton } from "@/components/actions";
export const metadata = { title: "Instructor studio" };
export default async function Instructor() {
  const user = await pageUser("INSTRUCTOR");
  const courses = await db.course.findMany({
    where: user.roles.includes("ADMIN") ? {} : { ownerId: user.id },
    include: {
      revisions: { orderBy: { version: "desc" }, take: 1 },
      _count: { select: { enrollments: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <div className="container section">
      <PageHeading
        eyebrow="INSTRUCTOR STUDIO"
        title="Share what you know."
        description="Turn your experience into someone else’s next chapter."
      >
        <Link href="/instructor/courses/import" className="outline-button">
          Import from LearnPress
        </Link>
        <Link href="/instructor/courses/new" className="button">
          Create a course +
        </Link>
      </PageHeading>
      {courses.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Latest revision</th>
                <th>Students</th>
                <th>Actions</th>
                <th scope="col">
                  <span className="sr-only">Public course</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.revisions[0]?.title}</strong>
                    <small>
                      {c.status.toLowerCase()} · version{" "}
                      {c.revisions[0]?.version}
                    </small>
                  </td>
                  <td>
                    <span className="tag sage">{c.revisions[0]?.state}</span>
                  </td>
                  <td>{c._count.enrollments}</td>
                  <td>
                    <div className="table-actions">
                      <Link
                        className="outline-button"
                        href={`/instructor/courses/${c.id}/edit`}
                      >
                        Edit
                      </Link>
                      <Link
                        className="outline-button"
                        href={`/instructor/courses/${c.id}/students`}
                      >
                        Students
                      </Link>
                      {c.revisions[0]?.state === "DRAFT" && (
                        <ActionButton path={`courses/${c.id}/submit`}>
                          Submit for review
                        </ActionButton>
                      )}
                      <ActionButton
                        className="outline-button"
                        path={`courses/${c.id}/clone`}
                        go="/instructor"
                      >
                        Duplicate
                      </ActionButton>
                    </div>
                  </td>
                  <td className="course-link-cell">
                    {c.status === "PUBLISHED" && c.publishedRevisionId && (
                      <ViewCourseArrow slug={c.slug} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="Your expertise belongs here."
          description="Create your first course and help someone take their next step."
          href="/instructor/courses/new"
          label="Create a course"
        />
      )}
    </div>
  );
}
