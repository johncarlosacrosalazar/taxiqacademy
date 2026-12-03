import type { User } from "@/generated/prisma/client";
import type { LearnPressImportReport } from "@/lib/learnpress-import";
import { learnPressMaxBytes } from "@/lib/learnpress-import";
import { AppError } from "./access";
import { parseLearnPressExport } from "./learnpress";
import { editCourse } from "./services";

export { LearnPressImportError } from "./learnpress";

export async function importLearnPress(request: Request, user: User) {
  const tooLarge = () =>
    new AppError(413, "Choose an XML export no larger than 8 MB.");
  if (Number(request.headers.get("content-length")) > learnPressMaxBytes)
    throw tooLarge();
  if (request.headers.get("content-type")?.split(";")[0] !== "application/xml")
    throw new AppError(415, "Send a LearnPress XML export.");
  const reader = request.body?.getReader();
  if (!reader) throw new AppError(400, "Choose a LearnPress XML export.");

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > learnPressMaxBytes) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  let xml: string;
  try {
    xml = new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks, size),
    );
  } catch {
    throw new AppError(400, "Export the LearnPress XML file as UTF-8.");
  }

  const courses = parseLearnPressExport(xml);
  const report: LearnPressImportReport = { courses: [] };
  for (const entry of courses) {
    if ("error" in entry && entry.error !== undefined) {
      report.courses.push({ title: entry.title, error: entry.error });
      continue;
    }
    const course = await editCourse(
      user,
      undefined,
      entry.course,
      entry.sourceKey,
    );
    report.courses.push({
      title: entry.title,
      id: course.id,
      alreadyImported: "alreadyImported" in course && course.alreadyImported,
      warnings: entry.warnings,
    });
  }
  return report;
}
