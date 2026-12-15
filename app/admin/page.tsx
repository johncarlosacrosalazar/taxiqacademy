import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { adminCookie, readAdmin } from "@/lib/server/admin";
import { db } from "@/lib/server/db";
import { SessionForm } from "./session-form";

export const metadata: Metadata = {
  title: "Registrations | Tax IQ Academy",
  robots: { index: false, follow: false },
};

const pageSize = 25;
const formatDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return <>
    <header className="site-header">
      <div className="site-width header-inner">
        <Image className="brand-logo" src="/tiqa-logo.png" alt="Tax IQ Academy" width={301} height={199} unoptimized />
        <Link href="/" className="header-caption">Tax Estimator</Link>
      </div>
    </header>
    <main className="site-width w-full py-8">
      <Suspense fallback={<p role="status">Loading admin panel…</p>}>
        <AdminContent searchParams={searchParams} />
      </Suspense>
    </main>
  </>;
}

async function AdminContent({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await connection();
  const session = await readAdmin((await cookies()).get(adminCookie)?.value);
  if (!session) return <section className="panel mx-auto max-w-md">
    <div className="panel-heading">
      <h2>Admin sign-in</h2>
      <p>Sign in to view estimator registrations.</p>
    </div>
    <SessionForm />
  </section>;

  const { page } = await searchParams;
  const requested = typeof page === "string" && /^\d{1,9}$/.test(page) ? Number(page) : 1;
  const contactFilter = { estimates: { some: {} } };
  const count = await db.contact.count({ where: contactFilter });
  const lastPage = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(lastPage, Math.max(1, requested));
  const contacts = await db.contact.findMany({
    where: contactFilter,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (current - 1) * pageSize,
    take: pageSize,
    select: { id: true, name: true, email: true, marketingConsent: true, createdAt: true },
  });

  return <section className="panel">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="panel-heading">
        <h2>Registrations</h2>
        <p>People whose calculated estimates were saved. Times shown in UTC.</p>
      </div>
      <SessionForm signedIn />
    </div>
    {contacts.length ? <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Saved estimator registrations</caption>
          <thead className="bg-brand-navy text-white">
            <tr>{["Name", "Email", "Marketing consent", "Saved at"].map((label) =>
              <th key={label} scope="col" className="px-4 py-3 whitespace-nowrap">{label}</th>)}</tr>
          </thead>
          <tbody>
            {contacts.map((contact) => <tr key={contact.id} className="border-b border-neutral-200">
              <td className="px-4 py-3">{contact.name}</td>
              <td className="px-4 py-3">{contact.email}</td>
              <td className="px-4 py-3">{contact.marketingConsent ? "Yes" : "No"}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                <time dateTime={contact.createdAt.toISOString()}>{formatDate.format(contact.createdAt)}</time>
              </td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <nav aria-label="Registration pages" className="mt-5 flex flex-wrap items-center gap-4 text-sm">
        {current > 1 && <Link prefetch={false} className="text-brand-navy underline" href={`/admin?page=${current - 1}`}>Previous</Link>}
        <span>Page {current} of {lastPage} · {count} total</span>
        {current < lastPage && <Link prefetch={false} className="text-brand-navy underline" href={`/admin?page=${current + 1}`}>Next</Link>}
      </nav>
    </> : <p>No registrations have been saved yet.</p>}
  </section>;
}
