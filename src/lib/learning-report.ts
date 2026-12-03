import { parseCurriculum } from "./curriculum";
import { readCourseSettings } from "./course-settings";

export type ReportRun = {
  completedAt: Date | null;
  revision: {
    curriculum: unknown;
    evaluation: string;
    passPercent: number;
    settings?: unknown;
  };
  progress: { itemId: string; completedAt: Date }[];
  attempts: {
    itemId: string;
    score: number | null;
    passed: boolean;
    startedAt: Date;
    submittedAt: Date | null;
  }[];
};

/** Report a single immutable course revision/run without mixing retakes. */
export function summarizeLearning(run: ReportRun) {
  const items = parseCurriculum(run.revision.curriculum);
  const completed = run.completedAt !== null;
  // Keep the final grade as it stood when the course was completed, even if
  // a learner subsequently submits another quiz attempt in that same run.
  const cutoff = run.completedAt?.getTime() ?? Infinity;
  const progress = run.progress.filter(
    (p) => p.completedAt.getTime() <= cutoff,
  );
  const attempts = run.attempts.filter(
    (a) =>
      a.submittedAt !== null &&
      a.submittedAt.getTime() <= cutoff &&
      a.score !== null,
  );
  const lessons = items
    .filter((i) => i.type === "LESSON")
    .map((item) => ({
      id: item.id,
      title: item.title,
      required: item.required,
      completed: progress.some((p) => p.itemId === item.id),
    }));
  const quizzes = items
    .filter((i) => i.type === "QUIZ")
    .map((item) => {
      const submitted = attempts.filter((a) => a.itemId === item.id);
      return {
        id: item.id,
        title: item.title,
        required: item.required,
        weight: item.questions.reduce((sum, q) => sum + q.points, 0),
        bestScore: submitted.length
          ? Math.max(...submitted.map((a) => a.score!))
          : null,
        passed: submitted.some((a) => a.passed),
        attempts: submitted.length,
        passPercent: item.passPercent,
      };
    });
  const requiredLessons = lessons.filter((l) => l.required);
  const finalQuiz = run.revision.evaluation === "FINAL_QUIZ";
  const settings = readCourseSettings(run.revision.settings);
  const requiredQuizzes = quizzes.filter(
    (q) => q.required && (!finalQuiz || q.id === settings.finalQuizId),
  );
  const lessonCount = requiredLessons.filter((l) => l.completed).length;
  const quizPassCount = requiredQuizzes.filter((q) => q.passed).length;
  const quizSubmittedCount = requiredQuizzes.filter(
    (q) => q.bestScore !== null,
  ).length;
  let total = requiredLessons.length + requiredQuizzes.length;
  let done = lessonCount + quizPassCount;
  if (run.revision.evaluation === "LESSONS_ONLY") {
    total = requiredLessons.length;
    done = lessonCount;
  } else if (run.revision.evaluation === "QUIZ_AVERAGE" || finalQuiz) {
    total = requiredQuizzes.length;
    done = quizSubmittedCount;
  }
  const graded =
    run.revision.evaluation !== "LESSONS_ONLY" && requiredQuizzes.length > 0;
  const scoresReady = requiredQuizzes.every((q) => q.bestScore !== null);
  const weight = requiredQuizzes.reduce((sum, q) => sum + q.weight, 0);
  const score =
    graded && scoresReady && weight > 0
      ? Math.round(
          (requiredQuizzes.reduce(
            (sum, q) => sum + q.bestScore! * q.weight,
            0,
          ) /
            weight) *
            100,
        ) / 100
      : null;
  const started = progress.length > 0 || run.attempts.length > 0;
  const status = completed
    ? "Completed"
    : !started
      ? "Not started"
      : "In progress";
  return {
    completed,
    status,
    graded,
    percent: total ? Math.round((done / total) * 100) : 0,
    done,
    total,
    lessons,
    quizzes,
    lessonCount,
    lessonTotal: requiredLessons.length,
    quizPassCount,
    quizTotal: requiredQuizzes.length,
    currentGrade: score,
    finalGrade: completed ? score : null,
    gradeLabel: !graded
      ? "Not graded"
      : !completed
        ? "Pending completion"
        : score === null
          ? "Unavailable"
          : `${score}%`,
    assessment:
      run.revision.evaluation === "LESSONS_ONLY"
        ? "Complete required lessons"
        : run.revision.evaluation === "QUIZ_AVERAGE"
          ? `Required quiz average of at least ${run.revision.passPercent}%`
          : finalQuiz
            ? `Score at least ${run.revision.passPercent}% on the selected final quiz`
            : "Complete required lessons and pass every required quiz",
  };
}
