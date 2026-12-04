import Link from "next/link";
import { Activity, ArrowLeft, ArrowRight, Search } from "lucide-react";
import type { AuditLog } from "@/generated/prisma/client";

const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});
const time = new Intl.DateTimeFormat("en-PH", {
  timeStyle: "medium",
  timeZone: "Asia/Manila",
});

function eventLabel(action: string) {
  if (action === "IMPERSONATION_STARTED") return "Logged in as user";
  if (action === "IMPERSONATION_ENDED") return "Returned to admin";
  const label = action.replaceAll("_", " ").toLowerCase();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function AdminActivityLog({
  logs,
  accountEmails,
  accountFilter,
  page,
}: {
  logs: AuditLog[];
  accountEmails: Map<string, string>;
  accountFilter: string;
  page: number;
}) {
  const events = logs.slice(0, 50);
  function pageUrl(number: number) {
    const params = new URLSearchParams({
      tab: "activity",
      activityPage: String(number),
    });
    if (accountFilter) params.set("account", accountFilter);
    return `/admin?${params}`;
  }

  return (
    <section className="admin-activity" aria-labelledby="activity-heading">
      <div className="admin-activity-toolbar">
        <div className="admin-activity-heading">
          <h2 id="activity-heading">Recent activity</h2>
          <p>
            {events.length} {events.length === 1 ? "event" : "events"} shown{" "}
            <span aria-hidden="true">·</span> Manila time
          </p>
        </div>
        <form
          action="/admin"
          role="search"
          aria-label="Filter activity by account"
        >
          <input type="hidden" name="tab" value="activity" />
          <label className="admin-activity-input">
            <span className="sr-only">Account email or ID</span>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              name="account"
              placeholder="Account email or ID"
              defaultValue={accountFilter}
              maxLength={254}
            />
          </label>
          <button className="button small-button" type="submit">
            Filter
          </button>
          {accountFilter && (
            <Link href="/admin?tab=activity" className="admin-activity-clear">
              Clear
            </Link>
          )}
        </form>
      </div>
      {events.length ? (
        <ol className="admin-activity-events" role="list">
          {events.map((event) => (
            <li className="admin-activity-event" key={event.id}>
              <div className="admin-activity-summary">
                <strong>{eventLabel(event.action)}</strong>
                {event.detail && <p>{event.detail}</p>}
                <details>
                  <summary>Record ID</summary>
                  <code>{event.targetId}</code>
                </details>
              </div>
              <dl className="admin-activity-accounts">
                <div>
                  <dt>Actor</dt>
                  <dd>{accountEmails.get(event.actorId) ?? event.actorId}</dd>
                </div>
                {event.subjectId && (
                  <div>
                    <dt>Affected account</dt>
                    <dd>
                      {accountEmails.get(event.subjectId) ?? event.subjectId}
                    </dd>
                  </div>
                )}
              </dl>
              <time dateTime={event.createdAt.toISOString()}>
                <strong>{date.format(event.createdAt)}</strong>
                <span>{time.format(event.createdAt)}</span>
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <div className="admin-activity-empty">
          <Activity size={22} aria-hidden="true" />
          <strong>
            {accountFilter
              ? "No events match this account."
              : "No activity found."}
          </strong>
        </div>
      )}
      {(page > 1 || logs.length > 50) && (
        <nav
          aria-label="Activity log pages"
          className="admin-activity-pagination"
        >
          <span>Page {page}</span>
          <div className="row">
            {page > 1 && (
              <Link
                className="outline-button small-button"
                href={pageUrl(page - 1)}
              >
                <ArrowLeft size={14} aria-hidden="true" /> Previous
              </Link>
            )}
            {logs.length > 50 && (
              <Link
                className="outline-button small-button"
                href={pageUrl(page + 1)}
              >
                Next <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
        </nav>
      )}
    </section>
  );
}
