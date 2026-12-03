import Link from "next/link";
import {
  CheckCircle2,
  PlayCircle,
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";
import { pageUser, AppError } from "@/server/access";
import { learningRun } from "@/server/services";
import { parseCurriculum, type Answers } from "@/lib/curriculum";
import { ActionButton } from "@/components/actions";
import { Quiz } from "@/components/quiz";
import { summarizeLearning } from "@/lib/learning-report";
import { readCourseSettings } from "@/lib/course-settings";
import { lockedActivityIds } from "@/lib/content-release";
export const metadata = { title: "Learning space" };
export default async function Learning({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const user = await pageUser();
  const { runId } = await params;
  const { item: itemId } = await searchParams;
  let run;
  try {
    run = await learningRun(user.id, runId);
  } catch (error) {
    if (error instanceof AppError)
      return (
        <div className="container section">
          <div className="empty">
            <h1>Learning access unavailable</h1>
            <p>{error.message}</p>
            <Link href="/dashboard" className="button">
              Back to my learning
            </Link>
          </div>
        </div>
      );
    throw error;
  }
  const items = parseCurriculum(run.revision.curriculum);
  const locked = readCourseSettings(run.revision.settings).sequentialRelease
    ? lockedActivityIds(items, run.progress, run.attempts)
    : new Set<string>();
  const item = items.find((i) => i.id === itemId) ?? items[0];
  const index = items.indexOf(item);
  const done = (id: string) =>
    run.progress.some((p) => p.itemId === id) ||
    run.attempts.some((a) => a.itemId === id && a.passed);
  const count = items.filter((i) => done(i.id)).length;
  const report = summarizeLearning(run);
  const attempts = run.attempts
    .filter((a) => a.itemId === item.id)
    .sort((a, b) => b.number - a.number);
  const active = attempts.find((a) => !a.submittedAt);
  const latest = attempts.find((a) => a.submittedAt);
  const showFeedback =
    !!latest &&
    !active &&
    (item.feedback === "AFTER_ATTEMPT" ||
      (item.feedback === "AFTER_LAST" && attempts.length >= item.attemptLimit));
  return (
    <div className="learn-layout">
      <aside className="learn-sidebar">
        <Link className="back-link" href="/dashboard">
          <ArrowLeft size={14} /> My learning
        </Link>
        <p className="eyebrow">YOUR LEARNING PATH</p>
        <h2>{run.revision.title}</h2>
        <p className="small muted">Passing rule: {report.assessment}.</p>
        <div className="row between small">
          <span>
            {count} / {items.length} activities
          </span>
          <strong>{Math.round((count / items.length) * 100)}%</strong>
        </div>
        <div className="progress-track">
          <i style={{ width: `${(count / items.length) * 100}%` }} />
        </div>
        <div className="sidebar-items">
          {[...new Set(items.map((i) => i.section))].map((section) => (
            <div key={section}>
              <h4>{section.toUpperCase()}</h4>
              {items
                .filter((i) => i.section === section)
                .map((i) => (
                  <Link
                    className={`learn-item ${i.id === item.id ? "active" : ""}`}
                    key={i.id}
                    href={`/learn/${runId}?item=${i.id}`}
                  >
                    {locked.has(i.id) ? (
                      <LockKeyhole size={17} aria-label="Locked" />
                    ) : done(i.id) ? (
                      <CheckCircle2 size={17} />
                    ) : i.type === "QUIZ" ? (
                      <ClipboardCheck size={17} />
                    ) : (
                      <PlayCircle size={17} />
                    )}
                    <span>{i.title}</span>
                  </Link>
                ))}
            </div>
          ))}
        </div>
      </aside>
      <article className="learn-content">
        {run.completedAt && (
          <p className="notice">Final grade: {report.gradeLabel}</p>
        )}
        {run.completedAt && (
          <div className="success">
            Course completed. You’ve earned a moment to celebrate.{" "}
            {run.revisionRunCount <= run.revision.retakeLimit && (
              <ActionButton
                path={`runs/${runId}/retake`}
                className="outline-button small-button"
                confirmMessage="Start a new course run? Your previous results will be preserved."
              >
                Start another course run
              </ActionButton>
            )}
          </div>
        )}
        <p className="eyebrow">
          {item.section.toUpperCase()} /{" "}
          {item.type === "LESSON" ? "LESSON" : "KNOWLEDGE CHECK"} {index + 1}
        </p>
        <h1>{item.title}</h1>
        <p className="small muted">
          {item.minutes} min · {item.required ? "Required" : "Optional"} ·
          Course run {run.number}
        </p>
        {locked.has(item.id) ? (
          <p className="notice">Complete the earlier required activities to unlock this activity.</p>
        ) : item.type === "LESSON" ? (
          <>
            {item.videoUrl && (
              <iframe
                className="video-frame"
                src={item.videoUrl}
                title={item.title}
                allowFullScreen
                sandbox="allow-scripts allow-same-origin allow-presentation"
              />
            )}
            <div className="lesson-body">{item.content}</div>
            {done(item.id) ? (
              <p className="success">✓ Lesson complete. Nice work.</p>
            ) : (
              <ActionButton
                path={`runs/${runId}/complete`}
                body={{ itemId: item.id }}
              >
                Mark lesson complete <CheckCircle2 size={17} />
              </ActionButton>
            )}
          </>
        ) : (
          <>
            <p className="prose">{item.content}</p>
            <Quiz
              key={item.id}
              runId={runId}
              itemId={item.id}
              questions={item.questions.map(
                ({ answers, explanation, ...safe }) => safe,
              )}
              attemptLimit={item.attemptLimit}
              attemptsUsed={attempts.length}
              timeLimit={item.timeLimit}
              passPercent={item.passPercent}
              active={
                active
                  ? {
                      id: active.id,
                      expiresAt: active.expiresAt?.toISOString() ?? null,
                      answers: active.answers as Answers,
                    }
                  : null
              }
              latest={
                latest ? { score: latest.score, passed: latest.passed } : null
              }
              feedback={
                showFeedback
                  ? item.questions.map((q) => ({
                      prompt: q.prompt,
                      answers: q.answers,
                      explanation: q.explanation,
                    }))
                  : []
              }
            />
          </>
        )}
        <div className="lesson-nav">
          {index > 0 ? (
            <Link
              className="text-link"
              href={`/learn/${runId}?item=${items[index - 1].id}`}
            >
              <ArrowLeft size={15} /> Previous activity
            </Link>
          ) : (
            <span />
          )}
          {index < items.length - 1 ? (
            <Link
              className="outline-button"
              href={`/learn/${runId}?item=${items[index + 1].id}`}
            >
              Next activity <ArrowRight size={15} />
            </Link>
          ) : (
            <Link className="outline-button" href="/dashboard">
              Back to my learning <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </article>
    </div>
  );
}
