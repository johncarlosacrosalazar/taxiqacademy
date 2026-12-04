import Link from "next/link";
import Form from "next/form";
import "./admin.css";
import { pageUser } from "@/server/access";
import { db } from "@/server/db";
import { PageHeading, Empty, ViewCourseArrow } from "@/components/ui";
import { ActionButton } from "@/components/actions";
import { RevokeEnrollment, SwitchAccount } from "@/components/admin-actions";
import { AdminManagement } from "@/components/admin-management";
import { AdminSidebar } from "@/components/admin-sidebar";
import {
  AdminProgressReport,
  type ProgressFilters,
} from "@/components/admin-progress-report";
import {
  Users,
  GraduationCap,
  CircleCheck,
  ClipboardList,
  Plus,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { AdminActivityLog } from "@/components/admin-activity-log";
import { AdminMailLog } from "@/components/admin-mail-log";
import { AdminUserSearch } from "@/components/admin-user-search";
import { StripeSettingsForm } from "@/components/stripe-settings-form";
import { SmtpSettingsForm } from "@/components/smtp-settings-form";
import { getSavedSmtpSettings } from "@/server/smtp-settings";
import { AdminCoupons } from "@/components/admin-coupons";
import { getPaymentSettings } from "@/server/payment-settings";
import { getOriginConfig } from "@/server/origins";
const sections = {
  mail: {
    title: "Mail log",
    description:
      "Review email send attempts and delivery errors across the academy.",
  },
  coupons: {
    title: "Coupons",
    description:
      "Create discount codes and choose which courses they apply to.",
  },
  settings: {
    title: "Settings",
    description: "Configure course payments and site email.",
  },
  courses: {
    title: "Courses",
    description: "Review, publish, and keep your course catalog growing.",
  },
  applications: {
    title: "Instructor applications",
    description: "Meet the people ready to share what they know.",
  },
  users: {
    title: "Users",
    description:
      "Manage the people who make your academy a learning community.",
  },
  enrollments: {
    title: "Enrollments",
    description: "Keep learners moving with the right access and support.",
  },
  activity: {
    title: "Activity log",
    description:
      "Review account, learning, payment, and administrative activity.",
  },
  progress: {
    title: "Progress & grades",
    description:
      "Follow each learner’s progress, completion, and final course results.",
  },
};
export const metadata = { title: "Academy administration" };
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<
    {
      tab?: string;
      account?: string;
      activityPage?: string;
      userSearch?: string;
      userRole?: string;
      userStatus?: string;
      couponAfter?: string;
      enrollmentSearch?: string;
      enrollmentCourse?: string;
      enrollmentAccess?: string;
      recipient?: string;
      mailStatus?: string;
      mailPage?: string;
    } & ProgressFilters
  >;
}) {
  const user = await pageUser("ADMIN");
  const {
    tab: requestedTab,
    account,
    activityPage,
    userSearch,
    userRole,
    userStatus,
    couponAfter,
    enrollmentSearch,
    enrollmentCourse,
    enrollmentAccess,
    recipient,
    mailStatus,
    mailPage,
    ...progressFilters
  } = await searchParams;
  const tab =
    requestedTab && Object.hasOwn(sections, requestedTab)
      ? (requestedTab as keyof typeof sections)
      : "courses";
  const section = sections[tab];
  if (tab === "mail") {
    const pending = await db.instructorApplication.count({
      where: { status: "PENDING" },
    });
    return (
      <div className="admin-shell">
        <AdminSidebar active={tab} pending={pending} name={user.name} />
        <div className="admin-content">
          <PageHeading
            title={section.title}
            description={section.description}
          />
          <AdminMailLog
            recipient={recipient}
            status={mailStatus}
            page={mailPage}
          />
        </div>
      </div>
    );
  }
  if (tab === "coupons") {
    const pending = await db.instructorApplication.count({
      where: { status: "PENDING" },
    });
    return (
      <div className="admin-shell">
        <AdminSidebar active={tab} pending={pending} name={user.name} />
        <div className="admin-content">
          <PageHeading
            title={section.title}
            description={section.description}
          />
          <AdminCoupons cursor={couponAfter} />
        </div>
      </div>
    );
  }
  if (tab === "settings") {
    const [config, smtp, pending] = await Promise.all([
      getPaymentSettings(),
      getSavedSmtpSettings(),
      db.instructorApplication.count({ where: { status: "PENDING" } }),
    ]);
    const checkoutLabel =
      config.checkoutMode === "stripe"
        ? config.live
          ? "Live Stripe checkout"
          : "Stripe test mode"
        : config.checkoutMode === "mock"
          ? "Simulated checkout"
          : "Paid checkout off";
    return (
      <div className="admin-shell">
        <AdminSidebar active={tab} pending={pending} name={user.name} />
        <div className="admin-content">
          <PageHeading
            title={section.title}
            description={section.description}
          />
          <div className="stack">
            <StripeSettingsForm
              mode={config.mode}
              checkoutLabel={checkoutLabel}
              hasApiKey={Boolean(config.secretKey)}
              hasWebhookSecret={Boolean(config.webhookSecret)}
              allowPromotionCodes={config.allowPromotionCodes}
              webhookUrl={`${getOriginConfig().baseURL}/api/payments/stripe`}
            />
            <SmtpSettingsForm
              settings={{
                enabled: smtp?.enabled ?? false,
                host: smtp?.host ?? process.env.SMTP_HOST ?? "",
                port: smtp?.port ?? (Number(process.env.SMTP_PORT) || 465),
                username: smtp?.username ?? process.env.SMTP_USER ?? "",
                fromAddress: smtp?.fromAddress ?? "",
                hasPassword: Boolean(smtp?.password),
              }}
            />
          </div>
        </div>
      </div>
    );
  }
  const userQuery =
    tab === "users" && typeof userSearch === "string"
      ? userSearch.trim().slice(0, 254)
      : "";
  const role =
    tab === "users" &&
    (userRole === "STUDENT" ||
      userRole === "INSTRUCTOR" ||
      userRole === "ADMIN")
      ? userRole
      : "";
  const status =
    tab === "users" && (userStatus === "active" || userStatus === "deleted")
      ? userStatus
      : "";
  const accountFilter =
    tab === "activity" && typeof account === "string"
      ? account.trim().slice(0, 254)
      : "";
  const activityPageNumber =
    typeof activityPage === "string" && /^\d{1,6}$/.test(activityPage)
      ? Math.max(1, Number(activityPage))
      : 1;
  const accountMatch =
    accountFilter &&
    (await db.user.findUnique({
      where: { email: accountFilter.toLowerCase() },
      select: { id: true },
    }));
  const accountId = accountMatch ? accountMatch.id : accountFilter;
  const showLearnerSupport = tab === "users" || tab === "enrollments";
  const enrollmentQuery =
    tab === "enrollments" && typeof enrollmentSearch === "string"
      ? enrollmentSearch.trim().slice(0, 254)
      : "";
  const enrollmentCourseId =
    tab === "enrollments" && typeof enrollmentCourse === "string"
      ? enrollmentCourse.slice(0, 200)
      : "";
  const enrollmentStatus =
    tab === "enrollments" &&
    (enrollmentAccess === "ACTIVE" ||
      enrollmentAccess === "EXPIRED" ||
      enrollmentAccess === "REVOKED")
      ? enrollmentAccess
      : "";
  const now = new Date();
  const hasEnrollmentFilters = Boolean(
    enrollmentQuery || enrollmentCourseId || enrollmentStatus,
  );
  const [
    users,
    courses,
    enrollments,
    applications,
    logs,
    completions,
    userCount,
    enrollmentCount,
    supportLearners,
    supportCourses,
  ] = await Promise.all([
    db.user.findMany({
      where: {
        OR: userQuery
          ? [
              { email: { contains: userQuery, mode: "insensitive" } },
              { name: { contains: userQuery, mode: "insensitive" } },
            ]
          : undefined,
        roles: role ? { has: role } : undefined,
        deletedAt:
          status === "active"
            ? null
            : status === "deleted"
              ? { not: null }
              : undefined,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        email: true,
        roles: true,
        emailVerified: true,
        deletedAt: true,
      },
    }),
    db.course.findMany({
      include: {
        owner: { select: { name: true } },
        revisions: { orderBy: { version: "desc" }, take: 1 },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    db.enrollment.findMany({
      where: {
        courseId: enrollmentCourseId || undefined,
        user: enrollmentQuery
          ? {
              OR: [
                { name: { contains: enrollmentQuery, mode: "insensitive" } },
                { email: { contains: enrollmentQuery, mode: "insensitive" } },
              ],
            }
          : undefined,
        status:
          enrollmentStatus === "EXPIRED"
            ? "ACTIVE"
            : enrollmentStatus || undefined,
        expiresAt: enrollmentStatus === "EXPIRED" ? { lte: now } : undefined,
        OR:
          enrollmentStatus === "ACTIVE"
            ? [{ expiresAt: null }, { expiresAt: { gt: now } }]
            : undefined,
      },
      include: {
        user: { select: { name: true, email: true } },
        runs: {
          include: { revision: true },
          orderBy: { number: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.instructorApplication.findMany({
      where: { status: "PENDING" },
      include: { user: { select: { name: true, email: true } } },
    }),
    tab === "activity"
      ? db.auditLog.findMany({
          where: accountId
            ? { OR: [{ actorId: accountId }, { subjectId: accountId }] }
            : undefined,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (activityPageNumber - 1) * 50,
          take: 51,
        })
      : [],
    db.enrollmentRun.count({ where: { status: "PASSED" } }),
    db.user.count(),
    db.enrollment.count(),
    showLearnerSupport
      ? db.user.findMany({
          orderBy: { email: "asc" },
          select: {
            email: true,
            enrollments: { select: { courseId: true } },
          },
        })
      : [],
    showLearnerSupport
      ? db.course.findMany({
          orderBy: { slug: "asc" },
          select: {
            id: true,
            slug: true,
            revisions: {
              orderBy: { version: "desc" },
              take: 1,
              select: { title: true },
            },
          },
        })
      : [],
  ]);
  const activityAccountIds = [
    ...new Set(
      logs.flatMap((log) =>
        log.subjectId ? [log.actorId, log.subjectId] : [log.actorId],
      ),
    ),
  ];
  const activityAccounts = activityAccountIds.length
    ? await db.user.findMany({
        where: { id: { in: activityAccountIds } },
        select: { id: true, email: true },
      })
    : [];
  const accountEmails = new Map(
    activityAccounts.map((account) => [account.id, account.email]),
  );
  return (
    <div className="admin-shell">
      <AdminSidebar
        active={tab}
        pending={applications.length}
        name={user.name}
      />
      <div className="admin-content">
        <div className="admin-breadcrumb">
          <span>Workspace</span>
          <ChevronRight size={13} aria-hidden="true" />
          <span>Administration</span>
          <ChevronRight size={13} aria-hidden="true" />
          <strong>{section.title}</strong>
        </div>
        <PageHeading title={section.title} description={section.description}>
          {tab !== "activity" && (
            <div className="row admin-course-actions">
              {tab === "courses" && (
                <Link
                  className="outline-button small-button"
                  href="/instructor/courses/import"
                >
                  Import from LearnPress
                </Link>
              )}
              <Link
                className="button small-button"
                href="/instructor/courses/new"
              >
                <Plus size={16} aria-hidden="true" />
                Create course
              </Link>
            </div>
          )}
        </PageHeading>
        {tab !== "activity" && (
          <div className="admin-stats">
            <div>
              <span className="admin-stat-icon sage">
                <Users size={20} aria-hidden="true" />
              </span>
              <span>
                Registered users<strong>{userCount}</strong>
              </span>
            </div>
            <div>
              <span className="admin-stat-icon blue">
                <GraduationCap size={20} aria-hidden="true" />
              </span>
              <span>
                Course enrollments<strong>{enrollmentCount}</strong>
              </span>
            </div>
            <div>
              <span className="admin-stat-icon lavender">
                <CircleCheck size={20} aria-hidden="true" />
              </span>
              <span>
                Completed course runs<strong>{completions}</strong>
              </span>
            </div>
            <div>
              <span className="admin-stat-icon peach">
                <ClipboardList size={20} aria-hidden="true" />
              </span>
              <span>
                Pending applications<strong>{applications.length}</strong>
              </span>
            </div>
          </div>
        )}
        {showLearnerSupport && (
          <details className="admin-support">
            <summary>
              <span className="admin-support-icon">
                <SlidersHorizontal size={18} aria-hidden="true" />
              </span>
              <span>
                <strong>Learner support tools</strong>
                <small>Manage access, enrollments, and instructor roles</small>
              </span>
              <span className="admin-support-action">
                Manage <ChevronRight size={15} aria-hidden="true" />
              </span>
            </summary>
            <AdminManagement
              learners={supportLearners}
              courses={supportCourses.map((c) => ({
                id: c.id,
                title: c.revisions[0]?.title ?? c.slug,
              }))}
            />
          </details>
        )}
        {tab !== "progress" && tab !== "activity" && (
          <div className="admin-list-heading">
            <h2>
              {tab === "courses"
                ? "Course catalog"
                : tab === "users"
                  ? "User directory"
                  : tab === "enrollments"
                    ? "Enrollment records"
                    : "Awaiting review"}
            </h2>
            <span aria-live={tab === "users" ? "polite" : undefined}>
              {
                {
                  courses: courses.length,
                  users: users.length,
                  enrollments: enrollments.length,
                  applications: applications.length,
                }[tab]
              }{" "}
              records shown
            </span>
          </div>
        )}
        {tab === "progress" && (
          <AdminProgressReport filters={progressFilters} />
        )}
        {tab === "courses" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Instructor</th>
                  <th>Status</th>
                  <th>Actions</th>
                  <th scope="col">
                    <span className="sr-only">Public course</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.revisions[0]?.title}</strong>
                      <small>Revision {c.revisions[0]?.version}</small>
                    </td>
                    <td>{c.owner.name}</td>
                    <td>
                      <span className="tag sage">{c.revisions[0]?.state}</span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <Link
                          href={`/instructor/courses/${c.id}/edit`}
                          className="outline-button"
                        >
                          Review content
                        </Link>
                        <Link
                          href={`/admin?tab=progress&courseId=${c.id}`}
                          className="outline-button"
                        >
                          Learner progress
                        </Link>
                        {c.revisions[0]?.state === "REVIEW" && (
                          <>
                            <ActionButton path={`courses/${c.id}/publish`}>
                              Publish
                            </ActionButton>
                            <ActionButton
                              path={`courses/${c.id}/return`}
                              className="outline-button"
                            >
                              Return to draft
                            </ActionButton>
                          </>
                        )}
                        {c.status === "PUBLISHED" && (
                          <ActionButton
                            className="outline-button"
                            path={`courses/${c.id}/archive`}
                            confirmMessage="Archive this course? Existing learners retain access, but new enrollments will stop."
                          >
                            Archive
                          </ActionButton>
                        )}
                      </div>
                    </td>
                    <td className="course-link-cell">
                      {c.status === "PUBLISHED" && c.publishedRevisionId && (
                        <ViewCourseArrow slug={c.slug} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === "applications" &&
          (applications.length ? (
            applications.map((a) => (
              <div className="panel" key={a.id}>
                <h3>{a.user.name}</h3>
                <p className="small muted">{a.user.email}</p>
                <p className="prose">{a.biography}</p>
                <p>
                  <strong>Teaching interests:</strong> {a.expertise}
                </p>
                <div className="row">
                  <ActionButton path={`applications/${a.id}/approve`}>
                    Approve instructor
                  </ActionButton>
                  <ActionButton
                    className="outline-button"
                    path={`applications/${a.id}/reject`}
                  >
                    Decline application
                  </ActionButton>
                </div>
              </div>
            ))
          ) : (
            <Empty
              title="All caught up."
              description="New instructor applications will appear here."
            />
          ))}
        {tab === "users" && (
          <>
            <AdminUserSearch query={userQuery} role={role} status={status} />
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Roles</th>
                    <th>Email verified</th>
                    <th className="admin-row-actions-cell">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5}>No users found.</td>
                    </tr>
                  )}
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        {u.deletedAt && <small>Soft-deleted</small>}
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <div className="admin-role-list">
                          {u.roles.map((role) => (
                            <span
                              className={`admin-role ${role === "ADMIN" ? "admin-role-primary" : ""}`}
                              key={role}
                            >
                              {role.charAt(0) + role.slice(1).toLowerCase()}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`admin-verification ${u.emailVerified ? "is-verified" : ""}`}
                        >
                          {u.emailVerified && (
                            <CircleCheck size={14} aria-hidden="true" />
                          )}
                          {u.emailVerified ? "Verified" : "Pending"}
                        </span>
                      </td>
                      <td className="admin-row-actions-cell">
                        <button
                          type="button"
                          className="admin-row-actions-trigger"
                          popoverTarget={`user-actions-${u.id}`}
                          aria-label={`Actions for ${u.email}`}
                        >
                          Actions <ChevronDown size={14} aria-hidden="true" />
                        </button>
                        <div
                          key={String(Boolean(u.deletedAt))}
                          id={`user-actions-${u.id}`}
                          popover="auto"
                          className="admin-row-actions-popover"
                        >
                          <Link
                            href={`/admin?tab=progress&userId=${u.id}`}
                            className="admin-row-action-item"
                          >
                            View progress
                          </Link>
                          {!u.deletedAt && !u.roles.includes("ADMIN") && (
                            <SwitchAccount userId={u.id} email={u.email} />
                          )}
                          {u.id !== user.id &&
                            (u.deletedAt ? (
                              <>
                                <ActionButton
                                  path={`users/${u.id}/restore`}
                                  className="admin-row-action-item"
                                >
                                  Restore account
                                </ActionButton>
                                <ActionButton
                                  path={`users/${u.id}/delete-permanently`}
                                  className="admin-row-action-item admin-row-action-danger"
                                  confirmMessage={`Permanently delete ${u.email}? This erases their account data and any courses they own, including other learners’ enrollment and progress in those courses. This cannot be undone.`}
                                >
                                  Delete permanently
                                </ActionButton>
                              </>
                            ) : (
                              <ActionButton
                                path={`users/${u.id}/soft-delete`}
                                className="admin-row-action-item admin-row-action-danger"
                                confirmMessage={`Delete ${u.email}? This signs them out and blocks sign-in. Their data is kept, and an admin can restore the account.`}
                              >
                                Delete
                              </ActionButton>
                            ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === "enrollments" && (
          <>
            <Form
              action="/admin"
              scroll={false}
              className="admin-user-search admin-enrollment-filters"
              aria-label="Filter enrollments"
              key={JSON.stringify([
                enrollmentQuery,
                enrollmentCourseId,
                enrollmentStatus,
              ])}
            >
              <input type="hidden" name="tab" value="enrollments" />
              <label>
                Student
                <input
                  type="search"
                  name="enrollmentSearch"
                  defaultValue={enrollmentQuery}
                  placeholder="Name or email"
                  maxLength={254}
                />
              </label>
              <label>
                Course
                <select
                  name="enrollmentCourse"
                  defaultValue={enrollmentCourseId}
                >
                  <option value="">All courses</option>
                  {supportCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.revisions[0]?.title ?? course.slug}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Access
                <select name="enrollmentAccess" defaultValue={enrollmentStatus}>
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="REVOKED">Revoked</option>
                </select>
              </label>
              <button type="submit" className="button small-button">
                Apply filters
              </button>
              {hasEnrollmentFilters && (
                <Link
                  href="/admin?tab=enrollments"
                  scroll={false}
                  className="admin-user-search-clear"
                >
                  Clear all
                </Link>
              )}
            </Form>
            <div className="table-wrap">
              <table className="admin-enrollment-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Access</th>
                    <th>Outcome</th>
                    <th className="admin-row-actions-cell">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        {hasEnrollmentFilters
                          ? "No enrollments match these filters."
                          : "No enrollments yet."}
                      </td>
                    </tr>
                  )}
                  {enrollments.map((enrollment) => {
                    const run = enrollment.runs[0];
                    const menuId = `enrollment-actions-${enrollment.id}`;
                    const canRevoke = enrollment.status === "ACTIVE";
                    const access =
                      canRevoke &&
                      enrollment.expiresAt &&
                      enrollment.expiresAt <= now
                        ? "EXPIRED"
                        : enrollment.status;
                    return (
                      <tr key={enrollment.id}>
                        <td>
                          <strong>{enrollment.user.name}</strong>
                          <small>{enrollment.user.email}</small>
                        </td>
                        <td className="admin-enrollment-course">
                          {run?.revision.title ?? "—"}
                        </td>
                        <td>
                          <span
                            className="admin-enrollment-status"
                            data-status={access}
                          >
                            {access.toLowerCase().replaceAll("_", " ")}
                          </span>
                        </td>
                        <td>
                          {run ? (
                            <span
                              className="admin-enrollment-status"
                              data-status={run.status}
                            >
                              {run.status.toLowerCase().replaceAll("_", " ")}
                            </span>
                          ) : (
                            <span className="muted">No run</span>
                          )}
                        </td>
                        <td className="admin-row-actions-cell">
                          {(run || canRevoke) && (
                            <>
                              <button
                                type="button"
                                className="admin-row-actions-trigger"
                                popoverTarget={menuId}
                                aria-label={`Enrollment actions for ${enrollment.user.name}${run ? ` in ${run.revision.title}` : ""}`}
                              >
                                Actions{" "}
                                <ChevronDown size={14} aria-hidden="true" />
                              </button>
                              <div
                                key={enrollment.status}
                                id={menuId}
                                popover="auto"
                                className="admin-row-actions-popover"
                              >
                                {run && (
                                  <Link
                                    className="admin-row-action-item"
                                    href={`/admin?tab=progress&run=${run.id}`}
                                  >
                                    Progress &amp; grade
                                  </Link>
                                )}
                                {canRevoke && (
                                  <RevokeEnrollment id={enrollment.id} />
                                )}
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === "activity" && (
          <AdminActivityLog
            logs={logs}
            accountEmails={accountEmails}
            accountFilter={accountFilter}
            page={activityPageNumber}
          />
        )}
      </div>
    </div>
  );
}
