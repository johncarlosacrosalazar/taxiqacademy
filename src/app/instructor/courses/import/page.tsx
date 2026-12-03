import Link from "next/link";
import { PageHeading } from "@/components/ui";
import { LearnPressImportForm } from "@/components/learnpress-import-form";
import { pageUser } from "@/server/access";

export const metadata = { title: "Import LearnPress courses" };

export default async function ImportCourses() {
  const user = await pageUser("INSTRUCTOR");
  const isAdmin = user.roles.includes("ADMIN");
  return (
    <div className="container section">
      <PageHeading
        title="Import LearnPress courses"
        description="Upload a LearnPress course XML export to create editable drafts."
      >
        <Link
          className="outline-button"
          href={isAdmin ? "/admin?tab=courses" : "/instructor"}
        >
          {isAdmin ? "Back to admin courses" : "Back to instructor studio"}
        </Link>
      </PageHeading>
      <LearnPressImportForm />
    </div>
  );
}
