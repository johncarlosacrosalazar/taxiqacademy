"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";

const subscribeToHydration = () => () => {};

export function SessionForm({ signedIn = false }: { signedIn?: boolean }) {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/session", {
        method: signedIn ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: signedIn ? undefined : JSON.stringify({
          username: fields.get("username"), password: fields.get("password"),
        }),
      });
      if (response.ok) {
        window.location.replace("/admin");
        return;
      }
      const result = await response.json().catch(() => null);
      setError(result?.error ?? "The request failed. Try again.");
    } catch {
      setError("Could not reach the server. Try again.");
    }
    setBusy(false);
  }

  return <form method="post" onSubmit={submit}>
    {error && <p role="alert" className="request-error">{error}</p>}
    <fieldset disabled={!hydrated || busy} className="fields">
      {!signedIn && <>
        <div className="field">
          <label htmlFor="admin-username">Username</label>
          <input id="admin-username" name="username" required maxLength={64} autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" name="password" type="password" required maxLength={128} autoComplete="current-password" />
        </div>
      </>}
      <button className={signedIn ? "secondary" : "primary"} type="submit">
        {signedIn ? (busy ? "Signing out…" : "Sign out") : (busy ? "Signing in…" : "Sign in")}
      </button>
    </fieldset>
  </form>;
}
