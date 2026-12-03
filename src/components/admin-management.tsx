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
  const [email, setEmail] = useState("");
  const [courseId, setCourseId] = useState("");
  const router = useRouter();
  const roleAction = action === "instructor" || action === "student";
  const filterEnrollments = action !== "enroll" && !roleAction;
  const selectedLearner = learners.find((learner) => learner.email === email);
  const visibleLearners = filterEnrollments && courseId
    ? learners.filter((learner) =>
        learner.enrollments.some((enrollment) => enrollment.courseId === courseId),
      )
    : learners;
  const visibleCourses = filterEnrollments && selectedLearner
    ? courses.filter((course) =>
        selectedLearner.enrollments.some((enrollment) => enrollment.courseId === course.id),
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
          const action = f.get("action");
          const confirmation =
            action === "revoke"
              ? "Remove this learner’s access to the selected course? Their learning history will be preserved."
              : action === "move-to-latest"
                ? "Start this learner on the latest published revision? Their previous run will remain in the history."
                : "";
          if (confirmation && !window.confirm(confirmation)) return;
          setBusy(true);
          setMessage("");
          setError("");
          try {
            await api(`management/${f.get("action")}`, {
              email: f.get("email"),
              courseId: roleAction ? "" : courseId,
              reason: f.get("reason"),
            });
            setMessage(
              "The change has been saved and recorded in the activity log.",
            );
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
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
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            >
              <option value="">
                {visibleLearners.length ? "Select a learner" : "No learners enrolled in this course"}
              </option>
              {visibleLearners.map((learner) => (
                <option value={learner.email} key={learner.email}>{learner.email}</option>
              ))}
            </select>
          </label>
          <label>
            Action
            <select
              name="action"
              value={action}
              onChange={(event) => {
                const next = event.currentTarget.value;
                setAction(next);
                if (
                  next === "instructor" ||
                  next === "student" ||
                  (next !== "enroll" && selectedLearner &&
                    !selectedLearner.enrollments.some((enrollment) => enrollment.courseId === courseId))
                ) setCourseId("");
              }}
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
              disabled={roleAction}
              required={!roleAction}
            >
              <option value="">
                {visibleCourses.length ? "Select a course" : "No courses for this learner"}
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
        <button className="button" disabled={busy}>
          {busy ? "Saving…" : "Apply change"}
        </button>
        {message && (
          <p className="success" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
