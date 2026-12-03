import Image from "next/image";
import Link from "next/link";
import { formatCoursePrice, readCourseSettings } from "@/lib/course-settings";
import { ArrowUpRight, BookOpen, Clock3 } from "lucide-react";
import { CourseThumbnail } from "./course-thumbnail";
export function Brand() {
  return (
    <Link href="/" className="brand">
      <Image
        src="/tax-iq-academy-logo.png"
        alt="TAX IQ ACADEMY"
        width={301}
        height={199}
        unoptimized
      />
    </Link>
  );
}
export function ViewCourseArrow({ slug }: { slug: string }) {
  return (
    <Link
      href={`/courses/${slug}`}
      className="outline-button course-link-arrow"
      aria-label="View course"
      title="View course"
    >
      <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  );
}
export function CourseCard({
  course,
}: {
  course: {
    slug: string;
    owner: { name: string };
    publishedRevision: {
      title: string;
      summary: string;
      category: string;
      level: string;
      color: string;
      duration: string;
      settings?: unknown;
    } | null;
  };
}) {
  const r = course.publishedRevision;
  if (!r) return null;
  const settings = readCourseSettings(r.settings);
  return (
    <Link href={`/courses/${course.slug}`} className="course-card">
      <CourseThumbnail src={settings.thumbnail} />
      <div className="course-card-body">
        <div className="row between">
          <span className={`tag ${r.color}`}>{r.category}</span>
          <span className="muted small">{r.level}</span>
        </div>
        {settings.featured && (
          <span className="tag sage" style={{ marginTop: 12 }}>
            Featured
          </span>
        )}
        <h3>{r.title}</h3>
        <p className="card-description">{r.summary}</p>
        <p className="small muted">By {course.owner.name}</p>
        <div className="card-bottom">
          <span>
            <Clock3 size={14} />
            {r.duration}
          </span>
          <strong>
            {settings.enrollmentOpen
              ? formatCoursePrice(settings.priceCents)
              : "Enrollment closed"}{" "}
            <ArrowUpRight size={17} />
          </strong>
        </div>
      </div>
    </Link>
  );
}
export function Empty({
  title,
  description,
  href,
  label,
}: {
  title: string;
  description: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="empty">
      <BookOpen size={32} />
      <h3>{title}</h3>
      <p>{description}</p>
      {href && (
        <Link className="button" href={href}>
          {label}
        </Link>
      )}
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading row between">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}
