"use client";
import { useState } from "react";
import { api } from "./actions";
import type { Item } from "@/lib/curriculum";
export function SaveToLibrary({ item }: { item: Item }) {
  const [status, setStatus] = useState("");
  return (
    <span>
      <button
        className="text-button"
        type="button"
        onClick={async () => {
          try {
            await api("library", item);
            setStatus("Saved to library");
          } catch (e) {
            setStatus((e as Error).message);
          }
        }}
      >
        Save to library
      </button>
      {status && <small role="status"> · {status}</small>}
    </span>
  );
}
export function ContentLibrary({
  onImport,
}: {
  onImport: (item: Item) => void;
}) {
  const [entries, setEntries] = useState<
    { id: string; title: string; type: string; content: Item }[] | null
  >(null);
  const [error, setError] = useState("");
  return (
    <div style={{ marginTop: 20 }}>
      <button
        type="button"
        className="outline-button small-button"
        onClick={async () => {
          if (entries) {
            setEntries(null);
            return;
          }
          try {
            const response = await fetch("/api/v1/library");
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            setEntries(data);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        {entries ? "Close content library" : "Add from your content library"}
      </button>
      {error && <p className="error">{error}</p>}
      {entries && (
        <div className="panel" style={{ marginTop: 15 }}>
          <p className="small muted">
            Each import creates an independent copy. Saved library entries
            remain unchanged.
          </p>
          {entries.length ? (
            entries.map((entry) => (
              <div className="curriculum-row" key={entry.id}>
                <span>
                  {entry.title} <small>({entry.type.toLowerCase()})</small>
                </span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    onImport({
                      ...entry.content,
                      id: crypto.randomUUID(),
                      questions: entry.content.questions.map((q) => ({
                        ...q,
                        id: crypto.randomUUID(),
                      })),
                    })
                  }
                >
                  Add copy +
                </button>
              </div>
            ))
          ) : (
            <p className="small">
              Your library is empty. Save a lesson or quiz from the editor to
              reuse it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
