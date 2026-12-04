import Form from "next/form";
import Link from "next/link";
import { db } from "@/server/db";
import { MailStatus, type Prisma } from "@/generated/prisma/client";

const statuses = [
  { value: MailStatus.ACCEPTED, label: "Accepted by provider" },
  { value: MailStatus.FAILED, label: "Failed" },
  { value: MailStatus.LOCAL, label: "Saved locally" },
  { value: MailStatus.PENDING, label: "Pending" },
] as const;
const dateTime = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});
const pageSize = 25;

export async function AdminMailLog({
  recipient,
  status,
  page,
}: {
  recipient?: string;
  status?: string;
  page?: string;
}) {
  const query =
    typeof recipient === "string" ? recipient.trim().slice(0, 254) : "";
  const selectedStatus = statuses.find(({ value }) => value === status);
  const where: Prisma.MailEventWhereInput = {
    status: selectedStatus?.value,
    recipient: query ? { contains: query, mode: "insensitive" } : undefined,
  };
  const [totals, count] = await Promise.all([
    db.mailEvent.groupBy({ by: ["status"], _count: { _all: true } }),
    db.mailEvent.count({ where }),
  ]);
  const currentPage = Math.min(
    Math.max(1, Math.ceil(count / pageSize)),
    Math.max(1, Math.floor(Number(page) || 1)),
  );
  const events = await db.mailEvent.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  });
  function pageUrl(next: number) {
    const params = new URLSearchParams({ tab: "mail", mailPage: String(next) });
    if (query) params.set("recipient", query);
    if (selectedStatus) params.set("mailStatus", selectedStatus.value);
    return `/admin?${params}`;
  }

  return (
    <>
      <dl className="admin-mail-totals" aria-label="All-time mail outcomes">
        {statuses.map(({ value, label }) => (
          <div key={value}>
            <dt>{label}</dt>
            <dd>
              {totals.find((row) => row.status === value)?._count._all ?? 0}
            </dd>
          </div>
        ))}
      </dl>
      <p className="muted small">
        Provider acceptance confirms the send request succeeded. Inbox delivery
        is untracked. Counts start when mail logging was enabled.
      </p>
      <Form
        action="/admin"
        scroll={false}
        role="search"
        aria-label="Filter mail log"
        key={JSON.stringify([query, selectedStatus?.value])}
        className="admin-user-search admin-enrollment-filters"
      >
        <input type="hidden" name="tab" value="mail" />
        <label>
          Recipient
          <input
            type="search"
            name="recipient"
            defaultValue={query}
            placeholder="Email address"
            maxLength={254}
          />
        </label>
        <label>
          Status
          <select name="mailStatus" defaultValue={selectedStatus?.value ?? ""}>
            <option value="">All statuses</option>
            {statuses.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button small-button">
          Filter
        </button>
        {(query || selectedStatus) && (
          <Link href="/admin?tab=mail" className="small">
            Clear filters
          </Link>
        )}
      </Form>
      <section aria-labelledby="mail-events-heading">
        <div className="admin-list-heading">
          <h2 id="mail-events-heading">Messages</h2>
          <span>
            {count} {count === 1 ? "message" : "messages"}
          </span>
        </div>
        <div className="table-wrap">
          <table className="admin-mail-table">
            <thead>
              <tr>
                <th>Message</th>
                <th>Recipient</th>
                <th>Status</th>
                <th>Time (Manila)</th>
              </tr>
            </thead>
            <tbody>
              {!events.length && (
                <tr>
                  <td colSpan={4}>
                    {query || selectedStatus
                      ? "No messages match these filters."
                      : "No email attempts logged yet."}
                  </td>
                </tr>
              )}
              {events.map((event) => (
                <tr key={event.id}>
                  <td>
                    <strong>{event.subject}</strong>
                    {event.detail && <small>{event.detail}</small>}
                  </td>
                  <td>{event.recipient}</td>
                  <td>
                    <span
                      className="admin-enrollment-status"
                      data-status={event.status}
                    >
                      {
                        statuses.find(({ value }) => value === event.status)
                          ?.label
                      }
                    </span>
                  </td>
                  <td>
                    <time dateTime={event.createdAt.toISOString()}>
                      {dateTime.format(event.createdAt)}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {count > pageSize && (
          <nav className="row" aria-label="Mail log pages">
            {currentPage > 1 && (
              <Link
                className="outline-button small-button"
                href={pageUrl(currentPage - 1)}
              >
                Previous
              </Link>
            )}
            {currentPage * pageSize < count && (
              <Link
                className="outline-button small-button"
                href={pageUrl(currentPage + 1)}
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
