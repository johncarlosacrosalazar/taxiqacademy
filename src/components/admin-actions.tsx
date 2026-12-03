"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
export function RevokeEnrollment({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <>
      <button
        className="outline-button danger-button"
        onClick={async () => {
          const reason = window.prompt(
            "Why is this enrollment being revoked? Learning history will be preserved.",
          );
          if (!reason) return;
          try {
            await api(`enrollments/${id}/revoke`, { reason });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Revoke access
      </button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
