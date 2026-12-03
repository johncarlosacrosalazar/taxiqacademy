import { notFound } from "next/navigation";
import Link from "next/link";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { courseSchema } from "@/lib/curriculum";
import { PageHeading } from "@/components/ui";
import { CourseEditor } from "@/components/course-editor";
import { ActionButton } from "@/components/actions";
export default async function EditCourse({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await pageUser("INSTRUCTOR");
  const { id } = await params;
  const course = await db.course.findUnique({
    where: { id },
    include: { revisions: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!course || (course.ownerId !== user.id && !user.roles.includes("ADMIN")))
    notFound();
  const r = course.revisions[0];
  return (
    <div className="container section course-editor-page">
      <Link className="back-link" href="/instructor">
        ← Instructor studio
      </Link>
      <PageHeading
        eyebrow={`VERSION ${r.version} · ${r.state}`}
        title="Edit course"
        description={r.title}
      >
        {course.status === "PUBLISHED" && course.publishedRevisionId && (
          <Link className="outline-button" href={`/courses/${course.slug}`}>
            View course
          </Link>
        )}
      </PageHeading>
      {(await searchParams).saved && (
        <p className="success">Your draft has been saved.</p>
      )}
      <div className="row" style={{ marginBottom: 25 }}>
        {user.roles.includes("ADMIN") && r.state === "REVIEW" && (
          <>
            <ActionButton path={`courses/${id}/publish`}>
              Publish course ↗
            </ActionButton>
            <ActionButton
              path={`courses/${id}/return`}
              className="outline-button"
            >
              Return to draft
            </ActionButton>
          </>
        )}
      </div>
      {r.state === "PUBLISHED" && (
        <p className="notice">
          Saving changes creates a new draft. Current students keep their
          existing course revision.
        </p>
      )}
      <CourseEditor
        key={`${r.id}-${r.state}`}
        courseId={id}
        value={courseSchema.parse(r)}
        locked={r.state === "REVIEW"}
      />
    </div>
  );
}
