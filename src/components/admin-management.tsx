"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
export function AdminManagement({
  courses,
}: {
  courses: { id: string; title: string }[];
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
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
              courseId: f.get("courseId"),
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
            <input type="email" name="email" required />
          </label>
          <label>
            Action
            <select name="action">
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
            <select name="courseId">
              <option value="">Select a course</option>
              {courses.map((c) => (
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
