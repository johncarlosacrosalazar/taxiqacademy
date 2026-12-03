import { notFound } from "next/navigation";
import Link from "next/link";
import { readCourseSettings } from "@/lib/course-settings";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { CertificateArtwork } from "@/components/certificate-artwork";
import { PrintCertificate } from "./print-certificate";
import styles from "./certificate.module.css";

export const metadata = { title: "Course certificate", robots: { index: false } };

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const user = await pageUser();
  const { runId } = await params;
  const run = await db.enrollmentRun.findFirst({
    where: { id: runId, enrollment: { userId: user.id }, status: "PASSED" },
    select: {
      completedAt: true,
      certificateRecipient: true,
      revision: { select: { title: true, settings: true } },
    },
  });
  if (!run?.completedAt || !run.certificateRecipient) notFound();
  const { certificate } = readCourseSettings(run.revision.settings);
  if (!certificate) notFound();
  const completionDate = new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(run.completedAt);

  return (
    <div className={styles.page}>
      <div className={styles.actions}>
        <Link className="text-link" href="/dashboard">My learning</Link>
        <PrintCertificate />
      </div>
      {certificate.background ? (
        <article aria-label={`Certificate of completion for ${run.revision.title}`}>
          <CertificateArtwork
            background={certificate.background}
            name={run.certificateRecipient}
            date={completionDate}
          />
        </article>
      ) : <article className={styles.certificate}>
        <p className={styles.issuer}>{certificate.issuer}</p>
        <h1>Certificate of completion</h1>
        <p>Awarded to</p>
        <p className={styles.recipient}>{run.certificateRecipient}</p>
        <p>for successfully completing</p>
        <h2>{run.revision.title}</h2>
        <p>Completed {completionDate}</p>
        <dl className={styles.details}>
          {certificate.providerNumber && <div><dt>CE provider number</dt><dd>{certificate.providerNumber}</dd></div>}
          {certificate.programNumber && <div><dt>CE program number</dt><dd>{certificate.programNumber}</dd></div>}
          {certificate.creditHours !== null && <div><dt>CE credit hours</dt><dd>{certificate.creditHours}</dd></div>}
        </dl>
        <p className={styles.reference}>Certificate ID {runId}</p>
      </article>}
    </div>
  );
}
