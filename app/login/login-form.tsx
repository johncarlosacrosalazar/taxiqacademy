"use client";

import { useActionState } from "react";
import { login } from "./actions";

const field = "mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export default function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium">
        Username or email
        <input className={field} name="identifier" autoComplete="username" maxLength={100} required />
      </label>
      <label className="block text-sm font-medium">
        Password
        <input className={field} type="password" name="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <button
        className="w-full rounded-lg bg-foreground px-4 py-2 font-medium text-background disabled:opacity-60"
        disabled={pending}
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
