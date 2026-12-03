import type { CourseSettings } from "@/lib/course-settings";
import type { CourseInput } from "@/lib/curriculum";

type CourseInformationData = Pick<
  CourseInput,
  "accessDays" | "category" | "passPercent"
> & {
  evaluation: string;
  level: string;
  curriculum: Pick<
    CourseInput["curriculum"][number],
    "id" | "type" | "required" | "attemptLimit"
  >[];
  settings: CourseSettings;
};

export function CourseInformation({
  course: r,
  headingId,
}: {
  course: CourseInformationData;
  headingId: string;
}) {
  const { settings, curriculum: items } = r;
  const finalExam =
    r.evaluation === "FINAL_QUIZ"
      ? items.find(
          (item) =>
            item.id === settings.finalQuizId &&
            item.type === "QUIZ" &&
            item.required,
        )
      : undefined;
  const info = settings.information;
  const creditTag = settings.tags
    .map((tag) => /^(\d+(?:\.\d+)?)\s*CE$/i.exec(tag.trim()))
    .find(Boolean);
  const creditHours = settings.certificate?.creditHours ?? creditTag?.[1];
  const information = [
    ["Field of Study", info?.fieldOfStudy?.trim() || r.category],
    ["CE Credit Hours", creditHours ?? "Not specified"],
    ["Delivery Format", "Self-paced"],
    [
      "Access Period",
      r.accessDays ? `${r.accessDays} days` : "Lifetime access",
    ],
    [
      "Downloadable Materials",
      info?.downloadableMaterials?.trim() || "Not specified",
    ],
    ["Language Options", settings.language.trim() || "Not specified"],
    ["Course Level", r.level],
    ["Mobile Friendly", "Yes"],
    [
      "Final Exam Passing Score",
      finalExam ? `${r.passPercent}%` : "Not applicable",
    ],
    [
      "Final Exam Retakes",
      finalExam ? finalExam.attemptLimit - 1 : "Not applicable",
    ],
    [
      "Open Book",
      info?.openBook === undefined
        ? "Not specified"
        : info.openBook
          ? "Yes"
          : "No",
    ],
    [
      "Certificate Included",
      settings.certificate ? "Available upon passing" : "No",
    ],
    [
      "Instructor Support",
      <a href="mailto:support@taxiqacademy.com">support@taxiqacademy.com</a>,
    ],
    [
      "CE Reporting",
      info?.ceReporting?.trim() ||
        (creditHours ? "Not specified" : "Not applicable"),
    ],
  ] as const;
  return (
    <table className="course-information" aria-labelledby={headingId}>
      <tbody>
        {information.map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
