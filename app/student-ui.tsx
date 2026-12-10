import { logout } from "./login/actions";
import styles from "./student.module.css";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function formatWordPressDate(value: string) {
  const date = new Date(value.slice(0, 10));
  return Number.isNaN(date.getTime()) ? null : dateFormatter.format(date);
}

export function AccountUnavailable() {
  return (
    <section className={styles.panel}>
      <h1>Account unavailable</h1>
      <p>This WordPress account is no longer available. Sign out to use another account.</p>
      <form action={logout}>
        <button className="button">Sign out</button>
      </form>
    </section>
  );
}
