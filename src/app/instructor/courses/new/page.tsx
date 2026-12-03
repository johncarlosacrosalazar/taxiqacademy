import { pageUser } from "@/server/access";
import { PageHeading } from "@/components/ui";
import { CourseEditor } from "@/components/course-editor";
export default async function NewCourse() {
  await pageUser("INSTRUCTOR");
  return (
    <div className="container section course-editor-page">
      <PageHeading
        eyebrow="INSTRUCTOR STUDIO"
        title="Create a course"
        description="Turn what you know into someone's next step."
      />
      <CourseEditor />
    </div>
  );
}
