import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
const pages = {
  login: ["Good to see you again.", "Pick up where your curiosity left off."],
  register: [
    "Make room for possibility.",
    "Your next chapter starts with one small step.",
  ],
  "forgot-password": [
    "Let’s get you back in.",
    "We’ll send you a link to reset your password.",
  ],
  "reset-password": [
    "A fresh start.",
    "Choose a new password for your account.",
  ],
} as const;
export default async function AuthPage({
  params,
}: {
  params: Promise<{ authPage: string }>;
}) {
  const { authPage } = await params;
  if (!(authPage in pages)) notFound();
  const mode = authPage as keyof typeof pages;
  const localMail =
    process.env.MAIL_MODE === "local" && process.env.NODE_ENV !== "production";
  return (
    <div className="auth-layout">
      <div className="auth-art">
        <span className="eyebrow">THE TAX IQ ACADEMY WAY</span>
        <h2>
          Stay curious.
          <br />
          Keep growing.
        </h2>
        <div className="auth-flower">✳</div>
        <p>Good things start with a willingness to learn.</p>
      </div>
      <div className="auth-panel">
        <h1>{pages[mode][0]}</h1>
        <p className="muted">
          {localMail && mode === "forgot-password"
            ? "The reset message will be saved in the local mail folder."
            : pages[mode][1]}
        </p>
        <Suspense>
          <AuthForm key={mode} mode={mode} localMail={localMail} />
        </Suspense>
        {localMail && (
          <p className="dev-note">
            Local development: verification and reset emails are saved in{" "}
            <code>.local/mail</code>.
          </p>
        )}
      </div>
    </div>
  );
}
