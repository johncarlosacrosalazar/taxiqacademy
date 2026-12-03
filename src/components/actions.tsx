"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "better-auth/react";
export const authClient = createAuthClient();
export async function api(path: string, body: unknown = {}, method = "POST") {
  const response = await fetch(`/api/v1/${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || data.error)
    throw new Error(data.error ?? "Something went wrong.");
  return data;
}
export function ActionButton({
  path,
  children,
  body,
  go,
  className = "button",
  confirmMessage,
}: {
  path: string;
  children: React.ReactNode;
  body?: unknown;
  go?: string;
  className?: string;
  confirmMessage?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="action-wrap">
      <button
        className={className}
        disabled={busy}
        onClick={async () => {
          if (confirmMessage && !window.confirm(confirmMessage)) return;
          setBusy(true);
          setError("");
          try {
            const data = await api(path, body);
            if (data.checkoutUrl) {
              window.location.assign(data.checkoutUrl);
              return;
            }
            if (data.runId) router.push(`/learn/${data.runId}`);
            else if (go) router.push(go);
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : children}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function SignOut() {
  const router = useRouter();
  return (
    <button
      className="text-button"
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
