import type { CertificateBackground } from "@/lib/course-settings";
import styles from "./certificate-artwork.module.css";

export function CertificateArtwork({
  background,
  name,
  date,
}: {
  background: CertificateBackground;
  name: string;
  date: string;
}) {
  return (
    <div className={styles.artwork}>
      {/* Uploaded artwork is a data URL, fitted at its original aspect ratio. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={background.image} alt="Course certificate artwork" />
      <div className={styles.fields}>
        {(["name", "date"] as const).map((key) => {
          const { x, y, size } = background[key];
          return (
            <span key={key} className={styles.field}
              style={{ left: `${x}%`, top: `${y}%`, fontSize: `${size}cqw` }}>
              {key === "name" ? name : date}
            </span>
          );
        })}
      </div>
    </div>
  );
}
