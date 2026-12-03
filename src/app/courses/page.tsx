import Link from "next/link";
import { Search } from "lucide-react";
import { catalog } from "@/server/services";
import { db } from "@/server/db";
import { CourseCard, Empty, PageHeading } from "@/components/ui";
export const metadata = { title: "Explore courses" };
export default async function Courses({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.slice(0, 200) ?? "";
  const category = params.category ?? "";
  const page = Math.max(1, Number(params.page) || 1);
  const [{ courses, total }, publishedCategories] = await Promise.all([
    catalog(q, category, page),
    db.courseRevision.findMany({
      where: { publishedFor: { status: "PUBLISHED" } },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    }),
  ]);
  const categories = new Set([
    "Development",
    "Design",
    "Business",
    ...publishedCategories.map((entry) => entry.category),
    ...(category ? [category] : []),
  ]);
  return (
    <div className="container section">
      <PageHeading
        eyebrow="FOLLOW YOUR CURIOSITY"
        title="Find your next chapter."
        description="Practical learning for whatever comes next."
      />
      <form className="search-bar" action="/courses">
        <Search size={20} />
        <input
          name="q"
          aria-label="Search courses"
          placeholder="What would you like to learn?"
          defaultValue={q}
        />
        <select name="category" aria-label="Category" defaultValue={category}>
          <option value="">All categories</option>
          {[...categories].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="button small-button">Search</button>
      </form>
      <p className="small muted result-count">
        {total} course{total !== 1 ? "s" : ""}
        {q && ` matching “${q}”`}
      </p>
      {courses.length ? (
        <div className="course-grid">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      ) : (
        <Empty
          title="A new direction?"
          description="Try another search or explore all our courses."
          href="/courses"
          label="See all courses"
        />
      )}
      <div className="pagination">
        {page > 1 && (
          <Link
            className="outline-button"
            href={`/courses?${new URLSearchParams({ q, category, page: String(page - 1) })}`}
          >
            Previous
          </Link>
        )}
        {page * 12 < total && (
          <Link
            className="outline-button"
            href={`/courses?${new URLSearchParams({ q, category, page: String(page + 1) })}`}
          >
            Next page
          </Link>
        )}
      </div>
    </div>
  );
}
