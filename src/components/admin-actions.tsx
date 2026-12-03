"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";

export function SwitchAccount({
  userId,
  email,
}: {
  userId?: string;
  email?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <button
        type="button"
        className={
          userId ? "admin-row-action-item" : "outline-button small-button"
        }
        disabled={busy}
        onClick={async () => {
          if (
            userId &&
            !window.confirm(
              `Log in as ${email}? Changes you make will affect this account.`,
            )
          )
            return;
          setBusy(true);
          setError("");
          try {
            const response = await fetch(
              userId ? "/api/auth/log-in-as" : "/api/auth/return-to-admin",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(userId ? { userId } : {}),
              },
            );
            if (!response.ok) {
              const result = await response.json();
              throw new Error(result.message ?? "Could not switch accounts.");
            }
            window.location.assign(userId ? "/dashboard" : "/admin?tab=users");
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not switch accounts.",
            );
            setBusy(false);
          }
        }}
      >
        {busy ? "Switching…" : userId ? "Log in as" : "Return to admin"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function RevokeEnrollment({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        className="admin-row-action-item admin-row-action-danger"
        disabled={busy}
        onClick={async () => {
          const reason = window.prompt(
            "Why is this enrollment being revoked? Learning history will be preserved.",
          );
          if (!reason) return;
          setError("");
          setBusy(true);
          try {
            await api(`enrollments/${id}/revoke`, { reason });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Revoking…" : "Revoke access"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
