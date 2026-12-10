"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "../student.module.css";

export default function Avatar({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map((part) => Array.from(part)[0]).join("").toUpperCase();

  return (
    <div className={styles.avatar}>
      {photoUrl && photoUrl !== failedUrl ? (
        <Image
          src={photoUrl}
          width={72}
          height={72}
          alt=""
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(photoUrl)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </div>
  );
}
