import { z } from "zod";
import { courseSettingsSchema } from "./course-settings";
export const questionSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(1).max(2000),
    type: z.enum(["SINGLE", "MULTIPLE", "TRUE_FALSE", "BLANK"]),
    options: z.array(z.string().min(1).max(500)).max(10),
    answers: z.array(z.string().min(1).max(500)).min(1).max(10),
    points: z.number().int().min(1).max(100).default(1),
    explanation: z.string().max(2000).default(""),
    caseSensitive: z.boolean().default(false),
  })
  .superRefine((q, ctx) => {
    if (
      q.type !== "BLANK" &&
      (q.options.length < 2 || q.answers.some((a) => !q.options.includes(a)))
    )
      ctx.addIssue({ code: "custom", message: "Choose valid answer options." });
    if (["SINGLE", "TRUE_FALSE"].includes(q.type) && q.answers.length !== 1)
      ctx.addIssue({
        code: "custom",
        message: "Choose exactly one correct answer.",
      });
    if (new Set(q.options).size !== q.options.length)
      ctx.addIssue({ code: "custom", message: "Options must be unique." });
  });
export const itemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  section: z.string().min(1).max(100),
  type: z.enum(["LESSON", "QUIZ"]),
  content: z.string().max(50000).default(""),
  videoUrl: z.string().max(500).default(""),
  preview: z.boolean().default(false),
  required: z.boolean().default(true),
  minutes: z.number().int().min(1).max(600).default(10),
  questions: z.array(questionSchema).max(100).default([]),
  attemptLimit: z.number().int().min(1).max(20).default(3),
  timeLimit: z.number().int().min(0).max(300).default(0),
  passPercent: z.number().int().min(1).max(100).default(70),
  feedback: z
    .enum(["AFTER_ATTEMPT", "AFTER_LAST", "NEVER"])
    .default("AFTER_LAST"),
});
export const curriculumSchema = z
  .array(itemSchema)
  .min(1)
  .max(200)
  .superRefine((items, ctx) => {
    if (new Set(items.map((i) => i.id)).size !== items.length)
      ctx.addIssue({ code: "custom", message: "Item IDs must be unique." });
    for (const item of items) {
      if (item.type === "QUIZ" && !item.questions.length)
        ctx.addIssue({
          code: "custom",
          message: "Quizzes need at least one question.",
        });
      if (
        new Set(item.questions.map((q) => q.id)).size !== item.questions.length
      )
        ctx.addIssue({
          code: "custom",
          message: "Question IDs must be unique.",
        });
      if (
        item.videoUrl &&
        !/^https:\/\/(www\.)?(youtube\.com\/embed\/|player\.vimeo\.com\/video\/)[a-zA-Z0-9_-]+$/.test(
          item.videoUrl,
        )
      )
        ctx.addIssue({
          code: "custom",
          message: "Use a YouTube embed or Vimeo player URL.",
        });
    }
  });
export const courseSchema = z
  .object({
    title: z.string().trim().min(5).max(150),
    summary: z.string().trim().min(10).max(300),
    description: z.string().max(10000),
    category: z.string().min(1).max(60),
    level: z.enum(["Beginner", "Intermediate", "Advanced"]),
    color: z.enum(["sage", "peach", "lavender", "blue"]),
    duration: z.string().max(60),
    requirements: z.string().max(2000).default(""),
    audience: z.string().max(2000).default(""),
    outcomes: z.array(z.string().min(1).max(300)).max(20),
    curriculum: curriculumSchema,
    accessDays: z.number().int().min(1).max(3650).nullable(),
    capacity: z.number().int().min(1).max(100000).nullable(),
    retakeLimit: z.number().int().min(0).max(10),
    evaluation: z.enum([
      "ALL_REQUIRED",
      "LESSONS_ONLY",
      "QUIZ_AVERAGE",
      "FINAL_QUIZ",
    ]),
    passPercent: z.number().int().min(1).max(100),
    settings: courseSettingsSchema.prefault({}),
  })
  .superRefine((c, ctx) => {
    if (
      c.evaluation === "FINAL_QUIZ" &&
      !c.curriculum.some(
        (i) =>
          i.id === c.settings.finalQuizId && i.type === "QUIZ" && i.required,
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["settings", "finalQuizId"],
        message: "Select a required quiz as the final assessment.",
      });
    if (
      c.evaluation === "LESSONS_ONLY" &&
      !c.curriculum.some((i) => i.type === "LESSON" && i.required)
    )
      ctx.addIssue({
        code: "custom",
        path: ["evaluation"],
        message: "Lesson assessment needs at least one required lesson.",
      });
    if (
      c.evaluation === "QUIZ_AVERAGE" &&
      !c.curriculum.some((i) => i.type === "QUIZ" && i.required)
    )
      ctx.addIssue({
        code: "custom",
        message: "Quiz assessment requires a required quiz.",
      });
    if (!c.curriculum.some((i) => i.required))
      ctx.addIssue({
        code: "custom",
        message: "Select at least one required item.",
      });
  });
export type Question = z.infer<typeof questionSchema>;
export type Item = z.infer<typeof itemSchema>;
export type CourseInput = z.infer<typeof courseSchema>;
export type Answers = Record<string, string[]>;
export const parseCurriculum = (value: unknown): Item[] =>
  curriculumSchema.parse(value);
export function grade(questions: Question[], answers: Answers) {
  let earned = 0;
  const total = questions.reduce((sum, q) => sum + q.points, 0);
  for (const q of questions) {
    const submitted = answers[q.id] ?? [];
    const normalize = (s: string) =>
      q.caseSensitive ? s.trim() : s.trim().toLocaleLowerCase("en-US");
    const correct =
      q.type === "BLANK"
        ? submitted.length === 1 &&
          q.answers.some((a) => normalize(a) === normalize(submitted[0]))
        : new Set(submitted).size === q.answers.length &&
          submitted.length === q.answers.length &&
          submitted.every((a) => q.answers.includes(a));
    if (correct) earned += q.points;
  }
  return total ? Math.round((earned / total) * 10000) / 100 : 0;
}
export function evaluate(
  items: Item[],
  completed: string[],
  attempts: { itemId: string; score: number | null; passed: boolean }[],
  mode: string,
  threshold: number,
  finalQuizId = "",
) {
  const lessons = items.filter((i) => i.required && i.type === "LESSON");
  const quizzes = items.filter((i) => i.required && i.type === "QUIZ");
  const lessonsDone = lessons.every((i) => completed.includes(i.id));
  if (mode === "LESSONS_ONLY") return lessons.length > 0 && lessonsDone;
  if (mode === "FINAL_QUIZ") {
    const final = quizzes.find((q) => q.id === finalQuizId);
    return (
      !!final &&
      attempts.some(
        (a) =>
          a.itemId === final.id && a.score !== null && a.score >= threshold,
      )
    );
  }
  if (mode === "QUIZ_AVERAGE") {
    if (
      !quizzes.length ||
      !quizzes.every((q) =>
        attempts.some((a) => a.itemId === q.id && a.score !== null),
      )
    )
      return false;
    const weights = quizzes.map((q) =>
      q.questions.reduce((sum, x) => sum + x.points, 0),
    );
    const sum = quizzes.reduce(
      (s, q, index) =>
        s +
        Math.max(
          ...attempts.filter((a) => a.itemId === q.id).map((a) => a.score ?? 0),
        ) *
          weights[index],
      0,
    );
    return sum / weights.reduce((a, b) => a + b, 0) >= threshold;
  }
  return (
    lessonsDone &&
    quizzes.every((q) => attempts.some((a) => a.itemId === q.id && a.passed))
  );
}
