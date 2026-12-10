import { Suspense } from "react";
import { redirect } from "next/navigation";
import LoginForm from "./login/login-form";
import styles from "./login/login.module.css";
import { readSession } from "./login/session";

async function SignIn() {
  if (await readSession()) redirect("/dashboard");
  return <LoginForm />;
}

export default function Home() {
  return (
    <div className={styles.layout}>
      <div className={styles.art}>
        <span className={styles.eyebrow}>THE TAX IQ ACADEMY WAY</span>
        <h2>Stay curious.<br />Keep growing.</h2>
        <div className={styles.flower} aria-hidden="true">✳</div>
        <p>Good things start with a willingness to learn.</p>
      </div>
      <section className={styles.panel} aria-label="Sign in">
        <Suspense fallback={<p>Loading…</p>}>
          <SignIn />
        </Suspense>
      </section>
    </div>
  );
}
