import { BookOpen, CheckCircle2 } from "lucide-react";
import { Suspense } from "react";
import { getStudentDashboard } from "../student-data";
import { AccountUnavailable, formatWordPressDate } from "../student-ui";
import styles from "../student.module.css";

export const metadata = { title: "My learning" };

async function Dashboard() {
  const data = await getStudentDashboard();
  if (!data) return <AccountUnavailable />;
  const { student, courses } = data;
  const passed = courses.filter((course) => course.graduation === "passed").length;

  return (
    <>
      <header className={styles.hero}>
        <h1>My learning</h1>
        <p>Welcome back, {student.displayName}.</p>
      </header>
      <dl className={styles.stats}>
        <div>
          <BookOpen aria-hidden="true" size={22} />
          <dt>Courses enrolled</dt>
          <dd>{courses.length}</dd>
        </div>
        <div>
          <CheckCircle2 aria-hidden="true" size={22} />
          <dt>Courses passed</dt>
          <dd>{passed}</dd>
        </div>
      </dl>
      <section className={styles.panel} aria-labelledby="courses-title">
        <div className={styles.panelHeading}>
          <h2 id="courses-title">Your courses</h2>
        </div>
        {courses.length > 0 ? (
          <ul className={styles.list}>
            {courses.map((course) => {
              const date = formatWordPressDate(course.enrolledAt);
              const status = course.graduation === "passed"
                ? "Passed"
                : course.graduation === "failed"
                  ? "Not passed"
                  : course.status === "finished" ? "Completed" : "In progress";
              return (
                <li key={course.id}>
                  <span className={styles.courseIcon}><BookOpen aria-hidden="true" size={18} /></span>
                  <div className={styles.courseTitle}>
                    <h3>{course.title}</h3>
                    {date && <p>Enrolled {date}</p>}
                  </div>
                  <span className={styles.status} data-status={status}>{status}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.empty}>You don’t have any enrolled courses yet.</p>
        )}
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className={styles.container}>
      <Suspense fallback={<p>Loading your courses…</p>}>
        <Dashboard />
      </Suspense>
    </div>
  );
}
