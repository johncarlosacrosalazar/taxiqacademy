import { CalendarDays, Mail, UserRound } from "lucide-react";
import { Suspense } from "react";
import { getStudentProfile } from "../student-data";
import { AccountUnavailable, formatWordPressDate } from "../student-ui";
import styles from "../student.module.css";
import Avatar from "./avatar";
import ProfileForm from "./profile-form";

export const metadata = { title: "Profile" };

async function Profile() {
  const student = await getStudentProfile();
  if (!student) return <AccountUnavailable />;

  const fields = [
    { label: "Username", value: student.username, icon: UserRound },
    { label: "Email address", value: student.email, icon: Mail },
    { label: "Member since", value: formatWordPressDate(student.registeredAt), icon: CalendarDays },
  ];

  return (
    <>
      <header className={`${styles.hero} ${styles.profileHeading}`}>
        <Avatar name={student.displayName} photoUrl={student.photoUrl} />
        <div>
          <h1>My profile</h1>
          <p>{student.displayName}</p>
        </div>
      </header>
      <div className={styles.profileGrid}>
        <section className={styles.panel} aria-labelledby="profile-title">
          <div className={styles.panelHeading}>
            <h2 id="profile-title">Edit profile</h2>
            <p>Update your name and how you introduce yourself.</p>
          </div>
          <ProfileForm initial={{
            displayName: student.displayName,
            firstName: student.firstName,
            lastName: student.lastName,
            bio: student.bio,
          }} />
        </section>
        <section className={styles.panel} aria-labelledby="account-title">
          <div className={styles.panelHeading}>
            <h2 id="account-title">Account details</h2>
          </div>
          <dl className={styles.accountDetails}>
            {fields.map(({ label, value, icon: Icon }) => value && (
              <div key={label}>
                <Icon aria-hidden="true" size={18} />
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return (
    <div className={styles.container}>
      <Suspense fallback={<p>Loading your profile…</p>}>
        <Profile />
      </Suspense>
    </div>
  );
}
