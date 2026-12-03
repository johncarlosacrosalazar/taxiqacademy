"use client";
import { useState } from "react";
import { authClient } from "./actions";
import { useRouter } from "next/navigation";
export function SettingsForm({ name }: { name: string }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        setMessage("");
        const data = new FormData(e.currentTarget);
        const result = await authClient.updateUser({
          name: String(data.get("name")),
        });
        if (result.error)
          setError(result.error.message ?? "Could not save profile.");
        else {
          setMessage("Your profile has been updated.");
          router.refresh();
        }
        setBusy(false);
      }}
    >
      <label>
        Display name
        <input
          name="name"
          required
          minLength={2}
          maxLength={100}
          defaultValue={name}
        />
      </label>
      <button className="button" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </button>
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
