"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  learnPressMaxBytes,
  type LearnPressImportReport,
} from "@/lib/learnpress-import";

export function LearnPressImportForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<LearnPressImportReport>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("export");
    setError("");
    setReport(undefined);
    if (
      !(file instanceof File) ||
      !file.size ||
      file.size > learnPressMaxBytes
    ) {
      setError("Choose a LearnPress XML export no larger than 8 MB.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/v1/learnpress-import", {
        method: "POST",
        headers: { "Content-Type": "application/xml" },
        body: file,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(
          result?.error ?? "The import could not be completed. Try again.",
        );
      }
      setReport(await response.json());
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The import could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="stack" onSubmit={submit} aria-busy={busy}>
        <label>
          LearnPress XML export (up to 8 MB)
          <input
            required
            type="file"
            name="export"
            accept=".xml,application/xml,text/xml"
            disabled={busy}
          />
        </label>
        <p className="muted">
          Review course content and settings in the editor before submitting for
          publication.
        </p>
        <p className="muted">
          Lesson text is imported as plain text. Files, certificates, checkout
          settings, and student records stay in LearnPress.
        </p>
        <div>
          <button className="button" disabled={busy}>
            {busy ? "Importing…" : "Import courses as drafts"}
          </button>
        </div>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {report && (
        <section
          className="section"
          aria-labelledby="import-report"
          aria-live="polite"
        >
          <h2 id="import-report">Import results</h2>
          <ul>
            {report.courses.map((course, index) => (
              <li key={index}>
                <strong>{course.title}</strong>
                {"error" in course ? (
                  <p className="error">{course.error}</p>
                ) : (
                  <>
                    <p>
                      {course.alreadyImported
                        ? "Already imported. Existing course kept."
                        : "Draft created."}{" "}
                      <Link
                        className="text-link"
                        href={`/instructor/courses/${course.id}/edit`}
                      >
                        Open course editor
                      </Link>
                    </p>
                    {!course.alreadyImported && course.warnings.length > 0 && (
                      <ul>
                        {course.warnings.map((warning) => (
                          <li key={warning}>{warning}</li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
