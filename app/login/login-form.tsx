"use client";

import { useActionState } from "react";
import { login } from "./actions";
import { wordpressLinks } from "../wordpress-links";
import styles from "./login.module.css";

export default function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <>
      <h1>Good to see you again.</h1>
      <p className={styles.intro}>Sign in with your Tax IQ Academy WordPress account.</p>
      <form action={action} className={styles.form}>
        <label>
          Username or email
          <input name="identifier" autoComplete="username" maxLength={100} required />
        </label>
        <label>
          Password
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className="button" disabled={pending}>
          {pending ? "Signing in…" : "Welcome back ↗"}
        </button>
        <a className={styles.reset} href={wordpressLinks.passwordReset}>Forgot your password?</a>
      </form>
    </>
  );
}
