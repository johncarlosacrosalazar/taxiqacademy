"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
export function ApplicationForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await api("applications", Object.fromEntries(data));
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Tell us about yourself
        <textarea
          name="biography"
          required
          minLength={30}
          maxLength={3000}
          placeholder="Your experience, your perspective, and what you love teaching…"
        />
      </label>
      <label>
        What would you like to teach?
        <textarea name="expertise" required minLength={5} maxLength={1000} />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy ? "Submitting…" : "Send instructor application ↗"}
      </button>
    </form>
  );
}
