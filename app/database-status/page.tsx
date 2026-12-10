import { Suspense } from "react";
import DatabaseStatus from "../database-status";

export const metadata = { title: "Database connections" };

export default function DatabaseStatusPage() {
  return (
    <section className="mx-auto my-16 w-[calc(100%-3rem)] max-w-md rounded-xl border border-[var(--line)] bg-white p-6">
      <h1 className="text-2xl font-semibold">Database connections</h1>
      <dl className="mt-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <dt>PostgreSQL</dt>
          <Suspense fallback={<dd>Checking…</dd>}>
            <DatabaseStatus database="postgres" />
          </Suspense>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt>MySQL</dt>
          <Suspense fallback={<dd>Checking…</dd>}>
            <DatabaseStatus database="mysql" />
          </Suspense>
        </div>
      </dl>
    </section>
  );
}
