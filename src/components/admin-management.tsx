"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
export function AdminManagement({
  courses,
  learners,
}: {
  courses: { id: string; title: string }[];
  learners: { email: string; enrollments: { courseId: string }[] }[];
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState("");
  const [emails, setEmails] = useState<string[]>([]);
  const [courseId, setCourseId] = useState("");
  const router = useRouter();
  const roleAction = action === "instructor" || action === "student";
  const filterEnrollments = action !== "enroll" && !roleAction;
  const selectedLearners = learners.filter((learner) => emails.includes(learner.email));
  const visibleLearners = filterEnrollments && courseId
    ? learners.filter((learner) =>
        learner.enrollments.some((enrollment) => enrollment.courseId === courseId),
      )
    : learners;
  const visibleCourses = filterEnrollments && selectedLearners.length
    ? courses.filter((course) =>
        selectedLearners.every((learner) =>
          learner.enrollments.some((enrollment) => enrollment.courseId === course.id),
        ),
      )
    : courses;
  return (
    <div className="panel">
      <h2>Support a learner</h2>
      <p className="small muted">
        Assign, remove, or restore enrollment, start a fresh course run while preserving
        history, or update instructor access.
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (!emails.length || (!roleAction && !courseId)) return;
          const confirmation =
            action === "revoke"
              ? "Remove the selected learners’ course access? Their learning history will be preserved."
              : action === "move-to-latest"
                ? "Start the selected learners on the latest published revision? Previous runs will remain in their history."
                : emails.length > 1
                  ? "Apply this change to all selected learners?"
                  : "";
          if (confirmation && !window.confirm(confirmation)) return;
          setBusy(true);
          setMessage("");
          setError("");

          const failures: { email: string; message: string }[] = [];
          try {
            for (const email of emails) {
              try {
                await api(`management/${action}`, {
                  email,
                  courseId: roleAction ? "" : courseId,
                  reason: f.get("reason"),
                });
              } catch (err) {
                failures.push({ email, message: (err as Error).message });
              }
            }
            const updated = emails.length - failures.length;
            if (updated) {
              setMessage(`Updated ${updated} of ${emails.length} learners. Changes were recorded in the activity log.`);
              router.refresh();
            }
            if (failures.length) {
              setEmails(failures.map((failure) => failure.email));
              setError(failures.map((failure) => `${failure.email}: ${failure.message}`).join("\n"));
            }
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <label>
            Student email
            <select
              name="email"
              multiple={!roleAction}
              size={roleAction ? undefined : 5}
              value={roleAction ? (emails[0] ?? "") : emails}
              onChange={(event) =>
                setEmails(Array.from(event.currentTarget.selectedOptions, (option) => option.value).filter(Boolean))
              }
              disabled={busy}
              required
            >
              {roleAction && <option value="">Select a learner</option>}
              {visibleLearners.map((learner) => (
                <option value={learner.email} key={learner.email}>{learner.email}</option>
              ))}
            </select>
            {!visibleLearners.length && <small>No learners enrolled in this course.</small>}
            {!roleAction && visibleLearners.length > 0 && (
              <small>Hold Ctrl or Command to select multiple learners. {emails.length} selected.</small>
            )}
          </label>
          <label>
            Action
            <select
              name="action"
              value={action}
              onChange={(event) => {
                const next = event.currentTarget.value;
                setAction(next);
                if (next === "instructor" || next === "student") {
                  setEmails(emails.slice(0, 1));
                  setCourseId("");
                } else if (
                  next !== "enroll" &&
                  !selectedLearners.every((learner) =>
                    learner.enrollments.some((enrollment) => enrollment.courseId === courseId),
                  )
                ) {
                  setCourseId("");
                }
              }}
              disabled={busy}
              required
            >
              <option value="">Select an action</option>
              <option value="enroll">Enroll in course</option>
              <option value="revoke">Remove course access</option>
              <option value="restore">Restore course access (lifetime)</option>
              <option value="restart">Start a fresh course run</option>
              <option value="move-to-latest">Move to latest published revision</option>
              <option value="instructor">Grant instructor access</option>
              <option value="student">Remove instructor access</option>
            </select>
          </label>
          <label>
            Course (for enrollment actions)
            <select
              name="courseId"
              value={courseId}
              onChange={(event) => setCourseId(event.currentTarget.value)}
              disabled={roleAction || busy}
              required={!roleAction}
            >
              <option value="">
                {visibleCourses.length ? "Select a course" : "No course shared by the selected learners"}
              </option>
              {visibleCourses.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reason for this change
            <input name="reason" required minLength={5} maxLength={1000} />
          </label>
        </div>
        <button className="button" disabled={busy || !emails.length || (!roleAction && !courseId)}>
          {busy ? "Saving…" : "Apply change"}
        </button>
        {message && (
          <p className="success" role="status">
            {message}
          </p>
        )}
        {error && (
          <div className="error" role="alert">
            {error.split("\n").map((message, index) => <div key={index}>{message}</div>)}
          </div>
        )}
      </form>
    </div>
  );
}
