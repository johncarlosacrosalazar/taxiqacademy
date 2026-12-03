import Link from "next/link";
import { getUser } from "@/server/access";
import { db } from "@/server/db";
import { PageHeading } from "@/components/ui";
import { ApplicationForm } from "@/components/application-form";
export default async function Teach() {
  const user = await getUser();
  const application = user
    ? await db.instructorApplication.findUnique({ where: { userId: user.id } })
    : null;
  return (
    <div className="container narrow section">
      <PageHeading
        eyebrow="BECOME AN INSTRUCTOR"
        title="Your experience can open doors."
        description="Share your skills through thoughtful, practical courses."
      />
      <div className="panel">
        <h2>Teach what matters to you.</h2>
        <p className="muted">
          Create focused lessons, build meaningful knowledge checks, and follow
          your students’ progress. Our team reviews each course before it goes
          live.
        </p>
        {!user ? (
          <Link className="button" href="/register">
            Create an account to apply ↗
          </Link>
        ) : user.roles.includes("INSTRUCTOR") ||
          user.roles.includes("ADMIN") ? (
          <Link className="button" href="/instructor">
            Open instructor studio ↗
          </Link>
        ) : application?.status === "PENDING" ? (
          <p className="success">
            Your application is with our team. We’ll review your experience and
            teaching interests.
          </p>
        ) : (
          <>
            {application?.status === "REJECTED" && (
              <p className="notice">
                Your previous application wasn’t approved. You can update your
                details and apply again.
              </p>
            )}
            <ApplicationForm />
          </>
        )}
      </div>
    </div>
  );
}
