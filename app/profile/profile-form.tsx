"use client";

import { Check, Save } from "lucide-react";
import { useActionState, useState } from "react";
import type { ProfileDetails } from "../student-data";
import styles from "../student.module.css";
import { saveProfile } from "./actions";

export default function ProfileForm({ initial }: { initial: ProfileDetails }) {
  const [details, setDetails] = useState(initial);
  const [result, action, pending] = useActionState(saveProfile, null);
  const fields = [
    { name: "displayName", label: "Display name", maxLength: 250, autoComplete: "nickname" },
    { name: "firstName", label: "First name", maxLength: 100, autoComplete: "given-name" },
    { name: "lastName", label: "Last name", maxLength: 100, autoComplete: "family-name" },
  ] as const;

  return (
    <form action={action} className={styles.profileForm}>
      <div className={styles.nameFields}>
        {fields.map(({ name, label, maxLength, autoComplete }) => (
          <label key={name} className={name === "displayName" ? styles.fullField : undefined}>
            {label}
            <input
              name={name}
              maxLength={maxLength}
              required={name === "displayName"}
              autoComplete={autoComplete}
              value={details[name]}
              onChange={(event) => setDetails({ ...details, [name]: event.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        About me
        <textarea
          name="bio"
          rows={4}
          maxLength={2000}
          placeholder="Tell us a little about yourself"
          value={details.bio}
          onChange={(event) => setDetails({ ...details, bio: event.target.value })}
        />
      </label>
      <div className={styles.formFooter}>
        {result && (
          <p role={result.success ? "status" : "alert"} data-success={result.success}>
            {result.success && <Check aria-hidden="true" size={16} />}
            {result.message}
          </p>
        )}
        <button className="button" disabled={pending}>
          <Save aria-hidden="true" size={16} />
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
