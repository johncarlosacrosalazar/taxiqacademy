import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { Check, PlayCircle, ArrowLeft, ClipboardCheck } from "lucide-react";
import { ProfileAvatar } from "@/components/profile-avatar";
import { profilePhotoSource } from "@/server/profile-photo";
import { db } from "@/server/db";
import { getUser } from "@/server/access";
import { parseCurriculum } from "@/lib/curriculum";
import { CourseInformation } from "@/components/course-information";
import { CourseThumbnail } from "@/components/course-thumbnail";
import { ActionButton } from "@/components/actions";
import { formatCoursePrice, readCourseSettings } from "@/lib/course-settings";
import { paymentMode } from "@/server/checkout";
export default async function CourseDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { slug } = await params;
  const course = await db.course.findUnique({
    where: /^learnpress-[0-9a-f]{24}$/.test(slug)
      ? { learnPressKey: slug }
      : { slug },
    include: {
      publishedRevision: true,
      owner: { select: { name: true, roles: true, profilePhoto: true } },
    },
  });
  if (!course || course.status !== "PUBLISHED" || !course.publishedRevision)
    notFound();
  const returnedFromCheckout = (await searchParams).checkout === "returned";
  if (slug !== course.slug)
    permanentRedirect(
      `/courses/${course.slug}${returnedFromCheckout ? "?checkout=returned" : ""}`,
    );
  const r = course.publishedRevision;
  const items = parseCurriculum(r.curriculum);
  const user = await getUser();
  const settings = readCourseSettings(r.settings);
  const mode = await paymentMode();
  const enrollment = user
    ? await db.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: course.id } },
        select: { id: true },
      })
    : null;
  return (
    <div className="container section">
      <Link href="/courses" className="back-link">
        <ArrowLeft size={16} /> Back to courses
      </Link>
      <div className="detail-grid">
        <article>
          <div className="row">
            <span className={`tag ${r.color}`}>{r.category}</span>
            <span className="small muted">{r.level}</span>
            {settings.featured && <span className="tag sage">Featured</span>}
          </div>
          <h1 className="detail-title">{r.title}</h1>
          <p className="lead">{r.summary}</p>
          <div className="row course-creator">
            <ProfileAvatar
              name={course.owner.name}
              photo={profilePhotoSource(course.owner.profilePhoto)}
              administrator={course.owner.roles.includes("ADMIN")}
              size={44}
            />
            <span>
              <span className="muted">Created by</span>{" "}
              <strong>{course.owner.name}</strong>
            </span>
          </div>
          {settings.tags.length > 0 && (
            <div className="row" style={{ flexWrap: "wrap", marginTop: 20 }}>
              {settings.tags.map((tag) => (
                <span key={tag} className="tag sage">
                  {tag}
                </span>
              ))}
            </div>
          )}
          <section className="detail-section">
            <h2>About this course</h2>
            <p className="prose">{r.description}</p>
          </section>
          <section className="outcome-panel">
            <h3>What you’ll take away</h3>
            <div className="outcome-grid">
              {r.outcomes.map((o) => (
                <p key={o}>
                  <Check size={17} />
                  {o}
                </p>
              ))}
            </div>
          </section>
          {(r.audience || r.requirements) && (
            <section className="detail-section">
              <h3>Who this is for</h3>
              <p className="prose">{r.audience}</p>
              <h3>Before you start</h3>
              <p className="prose">
                {r.requirements || "Just bring your curiosity."}
              </p>
            </section>
          )}
          {settings.faqs.length > 0 && (
            <section className="detail-section">
              <h2>Frequently asked questions</h2>
              {settings.faqs.map((faq, index) => (
                <details key={index} className="preview-details">
                  <summary>{faq.question}</summary>
                  <p className="prose">{faq.answer}</p>
                </details>
              ))}
            </section>
          )}
          <section className="detail-section">
            <h2>Your learning path</h2>
            {[...new Set(items.map((i) => i.section))].map((section) => (
              <div key={section} className="curriculum-section">
                <h3>{section}</h3>
                {items
                  .filter((i) => i.section === section)
                  .map((item) => (
                    <div key={item.id}>
                      <div className="curriculum-row">
                        <span>
                          {item.type === "QUIZ" ? (
                            <ClipboardCheck size={17} />
                          ) : (
                            <PlayCircle size={17} />
                          )}{" "}
                          {item.title}
                        </span>
                        <span className="small muted">
                          {item.minutes} min
                          {item.preview && item.type === "LESSON"
                            ? " · Preview"
                            : ""}
                        </span>
                      </div>
                      {item.preview && item.type === "LESSON" && (
                        <details className="preview-details">
                          <summary>Read lesson preview</summary>
                          <p className="prose">{item.content}</p>
                        </details>
                      )}
                    </div>
                  ))}
              </div>
            ))}
          </section>
        </article>
        <aside className="enroll-card">
          <p className="eyebrow">INVEST IN YOUR NEXT CHAPTER</p>
          <CourseThumbnail src={settings.thumbnail} />
          <h2 className="enroll-price">
            {settings.enrollmentOpen ? (
              <>
                {formatCoursePrice(settings.priceCents)}
                <span>Full course access</span>
              </>
            ) : (
              "Enrollment closed"
            )}
          </h2>
          <p className="muted">A small step today. A new skill for tomorrow.</p>
          {!settings.enrollmentOpen && !enrollment ? (
            <p className="notice">
              Enrollment is currently closed. Please check back later.
            </p>
          ) : user && !enrollment && settings.priceCents > 0 ? (
            mode === "off" ? (
              <p className="notice">
                Online payments are currently unavailable.
              </p>
            ) : (
              <>
                {returnedFromCheckout && (
                  <p className="notice">
                    If you just paid, refresh this page or check My learning for
                    access.
                  </p>
                )}
                <ActionButton
                  path={`courses/${course.id}/checkout`}
                  body={{ simulate: mode === "mock" }}
                >
                  {mode === "mock" ? "Simulate payment" : "Pay with Stripe"}
                </ActionButton>
                {mode === "mock" && (
                  <p className="small muted">
                    Test payment. No money will be charged.
                  </p>
                )}
              </>
            )
          ) : user ? (
            <ActionButton path={`courses/${course.id}/enroll`}>
              {enrollment ? "Continue learning" : "Start learning"}{" "}
              <span>↗</span>
            </ActionButton>
          ) : (
            <Link href="/register" className="button">
              Create an account to enroll ↗
            </Link>
          )}
          <section
            className="enroll-information"
            aria-labelledby="course-information-heading"
          >
            <h2 id="course-information-heading">Course Information</h2>
            <CourseInformation
              course={{ ...r, curriculum: items, settings }}
              headingId="course-information-heading"
            />
          </section>
          <p className="small muted enroll-activity-summary">
            {items.filter((item) => item.type === "LESSON").length} lessons
            {" ? "}
            {items.filter((item) => item.type === "QUIZ").length} knowledge
            checks
            {" ? "}
            {r.duration}
          </p>
          <p className="small muted">Your progress is saved as you learn.</p>
        </aside>
      </div>
    </div>
  );
}
