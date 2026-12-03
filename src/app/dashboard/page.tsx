import Link from "next/link";
import { ArrowUpRight, BookOpen, CheckCircle2, Flame } from "lucide-react";
import { ProfilePhotoForm } from "@/components/profile-photo-form";
import { profilePhotoSource } from "@/server/profile-photo";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { parseCurriculum } from "@/lib/curriculum";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { readCourseSettings } from "@/lib/course-settings";
import { PageHeading, Empty } from "@/components/ui";
export const metadata = { title: "My learning" };
export default async function Dashboard() {
  const user = await pageUser();
  const enrollments = await db.enrollment.findMany({
    where: { userId: user.id },
    include: {
      course: true,
      runs: {
        include: { revision: true, progress: true, attempts: true },
        orderBy: { number: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const completed = enrollments.filter(
    (e) => e.runs[0]?.status === "PASSED",
  ).length;
  const certificates = await db.enrollmentRun.findMany({
    where: {
      enrollment: { userId: user.id },
      status: "PASSED",
      completedAt: { not: null },
      certificateRecipient: { not: null },
    },
    select: { id: true, number: true, revision: { select: { title: true } } },
    orderBy: { completedAt: "desc" },
  });
  return (
    <div className="container section">
      <PageHeading
        eyebrow="YOUR PERSONAL LEARNING SPACE"
        title={`Keep growing, ${user.name.split(" ")[0]}.`}
        description="Every lesson is a step toward something new."
      >
        <Link href="/courses" className="outline-button">
          Explore courses <ArrowUpRight size={17} />
        </Link>
      </PageHeading>
      <section
        className="panel dashboard-profile"
        aria-labelledby="profile-heading"
      >
        <div>
          <h2 id="profile-heading">Your profile</h2>
          <p className="profile-name">{user.name}</p>
          <p className="muted profile-email">{user.email}</p>
          <p className="small muted">
            {user.emailVerified
              ? "Email verified"
              : "Email verification pending"}
          </p>
          <Link className="text-link" href="/settings">
            Edit profile details
          </Link>
        </div>
        <ProfilePhotoForm
          name={user.name}
          photo={profilePhotoSource(user.profilePhoto)}
        />
      </section>
      <div className="stat-grid">
        <div>
          <BookOpen />
          <span>
            Courses enrolled<strong>{enrollments.length}</strong>
          </span>
        </div>
        <div>
          <CheckCircle2 />
          <span>
            Courses completed<strong>{completed}</strong>
          </span>
        </div>
        <div>
          <Flame />
          <span>
            Lessons completed
            <strong>
              {enrollments.reduce(
                (n, e) => n + (e.runs[0]?.progress.length ?? 0),
                0,
              )}
            </strong>
          </span>
        </div>
      </div>
      <div className="section-title">
        <h2>Your learning journey</h2>
      </div>
      {enrollments.length ? (
        <div className="course-grid">
          {enrollments.map((e) => {
            const run = e.runs[0];
            const items = parseCurriculum(run.revision.curriculum);
            const done = items.filter((i) =>
              i.type === "LESSON"
                ? run.progress.some((p) => p.itemId === i.id)
                : run.attempts.some((a) => a.itemId === i.id && a.passed),
            ).length;
            const percent = Math.round((done / items.length) * 100);
            const accessible =
              e.status === "ACTIVE" &&
              (!e.expiresAt || e.expiresAt > new Date());
            return (
              <div className="course-card" key={e.id}>
                <CourseThumbnail
                  src={readCourseSettings(run.revision.settings).thumbnail}
                />
                <div className="course-card-body">
                  <span className="tag sage">
                    {!accessible
                      ? "Access inactive"
                      : run.status === "PASSED"
                        ? "Completed"
                        : "In progress"}
                  </span>
                  <h3>{run.revision.title}</h3>
                  <div className="row between small">
                    <span>
                      {done} of {items.length} activities
                    </span>
                    <strong>{percent}%</strong>
                  </div>
                  <div className="progress-track">
                    <i style={{ width: `${percent}%` }} />
                  </div>
                  {accessible ? (
                    <Link
                      className="button full-width"
                      href={`/learn/${run.id}`}
                    >
                      {run.completedAt ? "Review course" : "Continue learning"}{" "}
                      <ArrowUpRight size={17} />
                    </Link>
                  ) : (
                    <p className="small muted">
                      Contact your academy administrator to restore access.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty
          title="Your next chapter is waiting."
          description="Explore a course that sparks your curiosity and start learning today."
          href="/courses"
          label="Find your first course"
        />
      )}
      {certificates.length > 0 && (
        <section aria-labelledby="my-certificates">
          <h2 id="my-certificates">My certificates</h2>
          <ul>
            {certificates.map((certificate) => (
              <li key={certificate.id}>
                <Link
                  className="text-link"
                  href={`/certificates/${certificate.id}`}
                >
                  {certificate.revision.title}
                  {certificate.number > 1 && ` (run ${certificate.number})`}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
