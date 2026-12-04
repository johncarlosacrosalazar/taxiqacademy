import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeLearning, type ReportRun } from "../src/lib/learning-report";

const early = new Date("2026-11-01T01:00:00Z");
const completedAt = new Date("2026-11-01T02:00:00Z");
const later = new Date("2026-11-01T03:00:00Z");
const lesson = {
  id: "lesson",
  title: "Lesson",
  section: "Start",
  type: "LESSON",
  required: true,
};
const quiz = (id: string, points: number, required = true) => ({
  id,
  title: id,
  section: "Quizzes",
  type: "QUIZ",
  required,
  questions: [
    {
      id: "q",
      prompt: "Choose",
      type: "SINGLE",
      options: ["A", "B"],
      answers: ["A"],
      points,
    },
  ],
});
const attempt = (itemId: string, score: number, submittedAt = early) => ({
  itemId,
  score,
  passed: score >= 70,
  startedAt: early,
  submittedAt,
});
function run(overrides: Partial<ReportRun> = {}): ReportRun {
  return {
    completedAt: null,
    revision: {
      curriculum: [
        lesson,
        quiz("quiz", 2),
        quiz("quiz2", 8),
        quiz("optional", 100, false),
      ],
      evaluation: "ALL_REQUIRED",
      passPercent: 70,
    },
    progress: [],
    attempts: [],
    ...overrides,
  };
}

test("final grade weights best required quiz scores and freezes at completion", () => {
  const report = summarizeLearning(
    run({
      completedAt,
      progress: [{ itemId: "lesson", completedAt: early }],
      attempts: [
        attempt("quiz", 70),
        attempt("quiz", 100),
        attempt("quiz2", 75),
        attempt("optional", 0),
        attempt("quiz2", 100, later),
      ],
    }),
  );
  assert.equal(report.finalGrade, 80);
  assert.equal(report.gradeLabel, "80%");
  assert.equal(report.percent, 100);
  assert.equal(report.status, "Completed");
  assert.equal(report.quizzes.find((q) => q.id === "quiz2")?.attempts, 1);
});

test("unfinished courses distinguish pending grades, zero scores, and unsubmitted attempts", () => {
  const pending = summarizeLearning(run({ attempts: [attempt("quiz", 100)] }));
  assert.equal(pending.currentGrade, null);
  assert.equal(pending.finalGrade, null);
  assert.equal(pending.gradeLabel, "Pending completion");
  const zero = summarizeLearning(
    run({ attempts: [attempt("quiz", 0), attempt("quiz2", 0)] }),
  );
  assert.equal(zero.currentGrade, 0);
  assert.equal(zero.finalGrade, null);
  assert.equal(zero.percent, 0);
  const active = summarizeLearning(
    run({ attempts: [{ ...attempt("quiz", 100), submittedAt: null }] }),
  );
  assert.equal(active.currentGrade, null);
  assert.equal(active.status, "In progress");
  assert.equal(active.quizzes[0].bestScore, null);
});

test("a new retake starts independently with no grade or progress", () => {
  const report = summarizeLearning(run());
  assert.equal(report.percent, 0);
  assert.equal(report.status, "Not started");
  assert.equal(report.currentGrade, null);
  assert.equal(report.finalGrade, null);
});

test("lesson-only courses count lessons and do not assign a numeric grade", () => {
  const original = run();
  const report = summarizeLearning({
    ...original,
    completedAt,
    revision: { ...original.revision, evaluation: "LESSONS_ONLY" },
    progress: [{ itemId: "lesson", completedAt: early }],
    attempts: [attempt("quiz", 100), attempt("quiz2", 100)],
  });
  assert.equal(report.percent, 100);
  assert.equal(report.total, 1);
  assert.equal(report.finalGrade, null);
  assert.equal(report.gradeLabel, "Not graded");
});

test("quiz-average activity progress does not claim completion below the passing grade", () => {
  const original = run();
  const report = summarizeLearning({
    ...original,
    revision: { ...original.revision, evaluation: "QUIZ_AVERAGE" },
    progress: [{ itemId: "lesson", completedAt: early }],
    attempts: [attempt("quiz", 100), attempt("quiz2", 50)],
  });
  assert.equal(report.percent, 100);
  assert.equal(report.currentGrade, 60);
  assert.equal(report.status, "In progress");
  assert.equal(report.gradeLabel, "Pending completion");
});

test("missing historical quiz results are unavailable instead of an invented final zero", () => {
  const report = summarizeLearning(run({ completedAt }));
  assert.equal(report.finalGrade, null);
  assert.equal(report.gradeLabel, "Unavailable");
});

test("final-quiz reporting ignores other quizzes and reflects the selected quiz grade", () => {
  const original = run();
  const report = summarizeLearning({
    ...original,
    completedAt,
    revision: {
      ...original.revision,
      evaluation: "FINAL_QUIZ",
      settings: { finalQuizId: "quiz2" },
    },
    attempts: [attempt("quiz", 0), attempt("quiz2", 75)],
  });
  assert.equal(report.finalGrade, 75);
  assert.equal(report.percent, 100);
  assert.equal(report.total, 2);
  assert.equal(report.status, "Completed");
});

test("final-quiz course progress includes lessons before a quiz is submitted", () => {
  const original = run();
  const lessons = Array.from({ length: 17 }, (_, index) => ({
    ...lesson,
    id: `lesson-${index}`,
  }));
  const report = summarizeLearning({
    ...original,
    revision: {
      ...original.revision,
      curriculum: [...lessons, quiz("final", 1)],
      evaluation: "FINAL_QUIZ",
      settings: { finalQuizId: "final" },
    },
    progress: lessons
      .slice(0, 3)
      .map(({ id }) => ({ itemId: id, completedAt: early })),
  });
  assert.equal(report.percent, 17);
  assert.equal(report.lessonCount, 3);
  assert.equal(report.gradeLabel, "Pending completion");
});
