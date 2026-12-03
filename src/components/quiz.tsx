"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
import type { Answers, Question } from "@/lib/curriculum";
type SafeQuestion = Omit<Question, "answers" | "explanation">;
type Active = { id: string; expiresAt: string | null; answers: Answers } | null;
export function Quiz({
  runId,
  itemId,
  questions,
  attemptLimit,
  attemptsUsed,
  passPercent,
  timeLimit,
  active,
  latest,
  feedback,
}: {
  runId: string;
  itemId: string;
  questions: SafeQuestion[];
  attemptLimit: number;
  attemptsUsed: number;
  passPercent: number;
  timeLimit: number;
  active: Active;
  latest: { score: number | null; passed: boolean } | null;
  feedback: { prompt: string; answers: string[]; explanation: string }[];
}) {
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(active);
  const [answers, setAnswers] = useState<Answers>(active?.answers ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [now, setNow] = useState(Date.now());
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!attempt) return;
    const timer = setTimeout(async () => {
      try {
        const result = await api(`attempts/${attempt.id}/save`, { answers });
        if (result.expired || result.submitted) {
          setAttempt(null);
          router.refresh();
        } else setSaved("Answers saved");
      } catch (e) {
        setSaved("");
        setError((e as Error).message);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [answers, attempt, router]);
  const remaining = attempt?.expiresAt
    ? Math.max(
        0,
        Math.ceil((new Date(attempt.expiresAt).getTime() - now) / 1000),
      )
    : null;
  const update = (id: string, value: string[]) => {
    setAnswers({ ...answers, [id]: value });
    setSaved("Saving…");
  };
  return (
    <div>
      <div className="quiz-meta">
        <span>Passing score: {passPercent}%</span>
        <span>
          {attemptsUsed} of {attemptLimit} attempts used
        </span>
        <span>
          {timeLimit
            ? `${timeLimit} minute time limit`
            : "Take your time — no time limit"}
        </span>
      </div>
      {latest && !attempt && (
        <div className="quiz-result">
          <p className="eyebrow">YOUR LATEST RESULT</p>
          <h2>
            {latest.score}% · {latest.passed ? "You passed!" : "Keep going."}
          </h2>
          <p>
            {latest.passed
              ? "Well done. You’re building real momentum."
              : "Review the lessons and try again if you have attempts remaining."}
          </p>
          {feedback.map((q, i) => (
            <div className="feedback" key={i}>
              <strong>{q.prompt}</strong>
              <p>Correct answer: {q.answers.join(", ")}</p>
              <p>{q.explanation}</p>
            </div>
          ))}
        </div>
      )}
      {!attempt && attemptsUsed < attemptLimit && (
        <button
          className="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const a = await api(`runs/${runId}/quiz`, { itemId });
              setAttempt(a);
              setAnswers(a.answers ?? {});
              router.refresh();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? "Starting…"
            : latest
              ? "Try again ↗"
              : "Start knowledge check ↗"}
        </button>
      )}
      {!attempt && attemptsUsed >= attemptLimit && (
        <p className="notice">You have used all available quiz attempts.</p>
      )}
      {attempt && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await api(`attempts/${attempt.id}/submit`, { answers });
              setAttempt(null);
              router.refresh();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {remaining !== null && (
            <p role="timer" className="notice">
              {remaining
                ? `Time remaining: ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
                : "Time has expired. Submit to record this attempt."}
            </p>
          )}
          {questions.slice(page * 5, page * 5 + 5).map((q, index) => (
            <fieldset
              className="quiz-question"
              key={q.id}
              disabled={busy || remaining === 0}
            >
              <legend className="small muted">
                Question {page * 5 + index + 1} · {q.points} point
                {q.points !== 1 ? "s" : ""}
              </legend>
              <h3>{q.prompt}</h3>
              {q.type === "BLANK" ? (
                <input
                  aria-label={`Answer to question ${page * 5 + index + 1}`}
                  placeholder="Type your answer"
                  value={answers[q.id]?.[0] ?? ""}
                  onChange={(e) => update(q.id, [e.target.value])}
                />
              ) : (
                q.options.map((option) => (
                  <label className="answer-option" key={option}>
                    <input
                      type={q.type === "MULTIPLE" ? "checkbox" : "radio"}
                      name={q.id}
                      checked={(answers[q.id] ?? []).includes(option)}
                      onChange={(e) =>
                        update(
                          q.id,
                          q.type === "MULTIPLE"
                            ? e.target.checked
                              ? [...(answers[q.id] ?? []), option]
                              : (answers[q.id] ?? []).filter(
                                  (a) => a !== option,
                                )
                            : [option],
                        )
                      }
                    />
                    {option}
                  </label>
                ))
              )}
            </fieldset>
          ))}
          {questions.length > 5 && (
            <div className="row between">
              <button
                type="button"
                className="outline-button"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous questions
              </button>
              <span className="small">
                Page {page + 1} of {Math.ceil(questions.length / 5)}
              </span>
              <button
                type="button"
                className="outline-button"
                disabled={(page + 1) * 5 >= questions.length}
                onClick={() => setPage(page + 1)}
              >
                Next questions
              </button>
            </div>
          )}
          <div className="row between" style={{ marginTop: 20 }}>
            <button className="button" disabled={busy}>
              {busy ? "Submitting…" : "Submit answers ↗"}
            </button>
            <span className="small muted" role="status">
              {saved}
            </span>
          </div>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
