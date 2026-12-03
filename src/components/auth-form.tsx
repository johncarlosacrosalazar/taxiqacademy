"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "./actions";
export function AuthForm({
  mode,
  localMail,
}: {
  mode: "login" | "register" | "forgot-password" | "reset-password";
  localMail: boolean;
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const router = useRouter();
  const search = useSearchParams();
  if (mode === "register" && registrationComplete) {
    return (
      <div className="stack">
        <div role="status" className="success">
          <strong>Registration successful</strong>
          <div>
            {localMail ? (
              <>
                Open the verification email for your address in{" "}
                <code>.local/mail</code> and follow the link to finish setting
                up your account.
              </>
            ) : (
              "Check your inbox for a verification link to finish setting up your account."
            )}
          </div>
        </div>
        <p className="small muted">
          Already registered? Sign in or{" "}
          <Link href="/forgot-password">reset your password</Link>.
        </p>
        <div>
          <Link className="button" href="/login">
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        setBusy(true);
        const f = new FormData(event.currentTarget);
        try {
          let result;
          if (mode === "register")
            result = await authClient.signUp.email({
              name: String(f.get("name")),
              email: String(f.get("email")),
              password: String(f.get("password")),
              callbackURL: "/dashboard",
            });
          else if (mode === "login")
            result = await authClient.signIn.email({
              email: String(f.get("email")),
              password: String(f.get("password")),
            });
          else if (mode === "forgot-password")
            result = await authClient.requestPasswordReset({
              email: String(f.get("email")),
              redirectTo: "/reset-password",
            });
          else
            result = await authClient.resetPassword({
              newPassword: String(f.get("password")),
              token: search.get("token") ?? "",
            });
          if (result.error) throw new Error(result.error.message);
          if (mode === "login") {
            router.push("/dashboard");
            router.refresh();
          } else if (mode === "register") {
            setRegistrationComplete(true);
          } else {
            setNotice(
              mode === "forgot-password"
                ? localMail
                  ? "If an account exists, its reset link is saved in .local/mail."
                  : "If an account exists, a password reset link has been sent."
                : "Your password was updated. You can now sign in.",
            );
          }
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {mode === "register" && (
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            minLength={2}
            required
            placeholder="Alex Morgan"
          />
        </label>
      )}
      {mode !== "reset-password" && (
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </label>
      )}
      {mode !== "forgot-password" && (
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={10}
            maxLength={128}
            required
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            placeholder="At least 10 characters"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success">
          {notice}
        </p>
      )}
      <button className="button" disabled={busy}>
        {busy
          ? "Please wait…"
          : mode === "login"
            ? "Welcome back ↗"
            : mode === "register"
              ? "Create your account ↗"
              : mode === "forgot-password"
                ? "Send reset link"
                : "Update password"}
      </button>
      {mode === "login" ? (
        <>
          <Link className="small text-link" href="/forgot-password">
            Forgot your password?
          </Link>
          <p className="small muted">
            New here? <Link href="/register">Create an account</Link>
          </p>
        </>
      ) : (
        <p className="small muted">
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      )}
    </form>
  );
}
