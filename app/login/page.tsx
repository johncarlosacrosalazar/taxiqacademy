import Link from "next/link";
import { Suspense } from "react";
import { logout } from "./actions";
import LoginForm from "./login-form";
import { readSession } from "./session";

async function SignIn() {
  const user = await readSession();
  if (!user) return <LoginForm />;

  return (
    <div className="space-y-4">
      <p>Signed in as <strong>{user.displayName}</strong>.</p>
      <form action={logout}>
        <button className="rounded-lg border border-zinc-300 px-4 py-2 dark:border-zinc-700">
          Sign out
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-16">
      <Link href="/" className="text-sm underline">Tax IQ Academy</Link>
      <section className="mt-6 space-y-6 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
        <h1 className="text-2xl font-semibold">WordPress account</h1>
        <Suspense fallback={<p>Loading…</p>}>
          <SignIn />
        </Suspense>
      </section>
    </main>
  );
}
