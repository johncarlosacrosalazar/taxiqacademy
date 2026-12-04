# TAX IQ ACADEMY

A working local LMS built with Next.js App Router, TypeScript, PostgreSQL, Prisma, and Better Auth. The frontend and backend API live in this repository.

## Open the application

Use **http://localhost:3000**. In development, `localhost`, `127.0.0.1`, and IPv6 loopback are trusted on the actual Next.js listening port. If port 3000 is occupied, use the port printed by `npm.cmd run dev`. Authentication and application writes share this exact allowlist; arbitrary domains and other ports remain blocked. Each hostname has its own session, so sign in again if you switch hostnames. Production trusts only the origin configured in `BETTER_AUTH_URL`.

Development accounts for a student, instructor, and administrator are in the ignored file [`.local/demo-accounts.json`](.local/demo-accounts.json). The seed script generates a random password rather than shipping a fixed password in source control.

Three editable starter courses demonstrate development, design, and project planning. They are sample learning content, not accredited training.

## Local Windows setup

Requires Node.js 22.12+ and PostgreSQL 18 command-line tools. The development setup uses the PostgreSQL installation at `C:/Program Files/PostgreSQL/18/bin`; set `PG_BIN` if yours is elsewhere.

Run from this project directory in PowerShell:

```powershell
npm.cmd ci
npm.cmd run db:local
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

The local setup creates an isolated cluster under `.local/postgres`, listening only on `127.0.0.1:55432`. It does not modify the pre-existing Windows PostgreSQL service. It generates ignored `.env` credentials and creates the `theacademy` database. Re-running it preserves existing data. A stale PostgreSQL PID file after a crash needs inspection before removal; the helper deliberately does not erase a cluster or auto-reinitialize it.

Stop the Next.js process with Ctrl+C in its terminal. Stop this project's database with:

```powershell
npm.cmd run db:stop
```

For another PostgreSQL installation, copy `.env.example` to `.env`, supply your connection URL and a random authentication secret, then run the generate/migrate/seed steps. The seed command refuses non-local databases and production mode. Do not run `db:local` to initialize a second database after manually configuring `.env`.

## Workflows available

- **Visitor:** searchable and filtered course catalog, curriculum overview, text previews, registration, email verification, password recovery.
- **Student:** free enrollment, dashboard, protected learning pages, progress, single/multiple-choice, true/false and fill-in-the-blank quizzes, autosaved answers, attempt limits, timers, configured feedback, and course retakes.
- **Instructor:** create/edit draft courses, organize sections and activities, duplicate content, save/import lessons and quizzes from a personal library, submit revisions, view student progress, and duplicate courses.
- **Administrator:** review/publish/return/archive courses, approve instructor applications, grant/remove instructor access, manually enroll students, restore/revoke access, start fresh runs, and inspect audit records.

Published course revisions are immutable. Students retain their enrolled revision when a new version is published. A course retake creates a separate run; prior progress and quiz attempts are preserved. A library import creates an independent copy.

**Progress and grades:** open **Admin → Progress & grades**, or use **View progress** on a user and **Learner progress** on a course. Search learners, filter by course/completion, and open a run for lesson progress, quiz scores, completion date, and retake history. The report is paginated and includes earlier runs. A final grade uses the best submitted score for each required quiz, weighted by question points, as recorded at completion. Unfinished courses show a pending final grade; lesson-only courses are not numerically graded. Activity progress reaching 100% does not alone imply a passing quiz average. Instructors see progress and final grades for the latest run of students in their own courses.

## Course builder settings

In **Instructor Studio → Import from LearnPress** or **Admin → Courses → Import
from LearnPress**, upload a UTF-8 LearnPress
course XML export up to 8 MB. The importer creates drafts for review and keeps
existing courses when you upload the same source course again under the same
instructor account. Review the import report and open each draft in the course
editor before submitting it for publication.

The importer reads sections, lessons, quizzes, and single-choice,
multiple-choice, and true/false questions. It converts lesson HTML to plain text
and closes enrollment for paid courses. Files, certificates, checkout settings,
and student records require separate migration. Course-specific import issues
appear in the report.

The create/edit course workspace has a sidebar for Overview, Curriculum, Access & enrollment, Assessment, and Course details. Existing activities open individually to keep long curricula manageable. **Save & submit** saves current changes before sending the draft for administrator review. The unsaved-change indicator warns on browser reload/close; changes are not autosaved.

Course details support language, up to 12 tags, a featured badge, and up to 20 FAQs. These settings are versioned and become public after publication. Closing enrollment blocks new enrollments, including manual enrollment, while existing active learners keep their access. Featured badges do not change catalog order.

**Final quiz assessment** lets an instructor select a required quiz and a course passing percentage. Only that quiz's best submitted score determines course completion and the final grade; lessons and other quizzes do not affect that rule. The quiz's own passing percentage continues to determine its individual passed/not-passed result. Reports retain the grade at completion, and existing enrollments retain their previous course revision and settings.

To award a certificate, open **Course details** in the course editor, enable
**Award a completion certificate**, and enter the issuer and applicable CE
fields. For a custom layout, upload a PNG, JPEG, or WebP up to 400 KB and position
the learner name and completion date using the preview. Include fixed text
and applicable CE details in the artwork. Save, submit, and publish the revision. Students who pass that
revision can open **My certificates** under **My learning** and choose
**Print or save as PDF**. The certificate keeps the learner's name at
completion and the settings from the enrolled course revision. Existing
enrollments retain their original revisions. Historical WordPress certificates
require a separate migration.

**Content release:** In **Course details**, choose **Unlock in curriculum order** and publish the revision. Learners complete required lessons and pass required quizzes to unlock later activities. Optional activities do not block progression. Existing enrollments keep the settings of their enrolled revision. Public lesson previews remain available when explicitly enabled.

## Course pricing and payments

In a course editor, open **Access & enrollment**, set **Course price (USD)**,
and enable **Accept new enrollments**. Save and submit the revision, then
publish it from Admin. Use $0 for free enrollment or at least $0.50 for a paid
course. Published prices are attached to the course revision.

- For local development without a Stripe account, set `PAYMENTS_MODE=mock`
  and run `npm.cmd run dev`. Sign in as a learner and select **Simulate
  payment** on a paid course. No card details are requested or money charged.
  Keep simulated purchases in a development database.
- Configure Stripe credentials and enable checkout in **Admin → Settings**,
  or supply `PAYMENTS_MODE=stripe`, `STRIPE_SECRET_KEY`, and
  `STRIPE_WEBHOOK_SECRET` in the hosting environment. Saved credentials take
  precedence and are encrypted using the app's `BETTER_AUTH_SECRET`.
  Re-enter stored credentials if that secret changes.
  Set `BETTER_AUTH_URL` to the site's public HTTPS
  origin and configure a Stripe webhook at `/api/payments/stripe` for
  `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  and `checkout.session.expired`. Stripe test keys work in development.
  Production requires a live key. Stripe Checkout accepts card payments in USD.
- Turn on **Allow coupon codes** in Admin settings to accept Stripe promotion
  codes on new checkout sessions. Use **Admin → Coupons** to create and
  deactivate codes. A coupon can apply to all courses or a selected published
  course. Course-specific coupons use a stable product in Stripe. If you use
  a restricted API key, grant access to Coupons, Promotion Codes, and Products
  in addition to Checkout Sessions.
- Select **Disable new paid checkouts** in Admin settings to pause checkout
  while Stripe webhooks continue settling existing sessions. If the app uses
  the hosting payment mode, `PAYMENTS_MODE=off` has the same effect.
  Finish or expire existing Stripe sessions before switching Stripe accounts.

## Local email

With `MAIL_MODE=local` in development, verification and password-reset messages are JSON files in `.local/mail`. Open the relevant file and follow its link. No emails are sent externally in this mode.

For SMTP delivery, configure **Admin → Settings → SMTP email** and enable
the saved settings. The password is encrypted using `BETTER_AUTH_SECRET`.
Re-enter the password if that secret changes. With saved settings disabled,
the app uses the hosting environment.

For SMTP through the hosting environment, set `MAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, and `SMTP_PASSWORD` in the hosting environment. Set `MAIL_FROM`
to a sender allowed by the mailbox provider, or leave it empty to use
`SMTP_USER`. Port 465 uses TLS from connection start. Other ports require
STARTTLS. The deployment needs outbound access to the configured SMTP port.

For HTTP delivery, set `MAIL_API_URL`, `MAIL_API_KEY`, and `MAIL_FROM` for
a provider whose endpoint accepts `{from,to,subject,text}` with Bearer
authentication. Local file delivery is disabled in production.

## Verification

```powershell
npm.cmd run typecheck
npm.cmd test
# Keep npm.cmd run dev running in another terminal:
npm.cmd run test:integration
npm.cmd run build
```

Integration tests require the seeded local accounts and a running application. They create and remove only their own fixture course and learning records. They cover permission boundaries, concurrent enrollment, capacity, answer disclosure, grading, duplicate submission, revision isolation, retakes, and expired access.

Browser automation was unavailable during the initial implementation: the browser host was unavailable, and native computer use stopped because the current URL could not be verified. HTTP/server rendering and automated integration checks are not a substitute for visual, keyboard, and mobile browser verification.

## Architecture

- `src/app`: pages and API routes.
- `src/components`: interactive forms, quiz player, content editor, shared UI.
- `src/server/services.ts`: course lifecycle, access, enrollment, progress, grading, retakes.
- `src/server/auth.ts`: maintained authentication library configuration.
- `src/lib/curriculum.ts`: versioned curriculum validation and grading/completion rules.
- `prisma`: relational identity/enrollment/progress schema and committed migrations.
- `tests`: grading tests and HTTP/PostgreSQL integration coverage.

**Initial schema decision:** a course revision stores its validated curriculum as a JSON snapshot. Enrollment, runs, lesson completion, and quiz attempts are relational and reference that revision. This deliberately differs from the plan's fully normalized lesson/question tables: it provides immutable assessment content for this first implementation. Independent question-bank versioning and richer cross-course analytics remain future work; migrate snapshots rather than mutate published history when introducing those tables.

**Deployment:** this implementation targets a Node.js server with PostgreSQL. It was not published to Sites, whose Worker runtime differs from the requested standard Next.js/PostgreSQL deployment. No production hosting account or payment provider was configured.

See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [PROJECT_PLAN.md](PROJECT_PLAN.md), and [LEARNPRESS_FEATURE_AUDIT.md](LEARNPRESS_FEATURE_AUDIT.md) for scope and remaining work.
