# TAX IQ ACADEMY — Project Plan

Prepared: November 3, 2026

Reviewed against LearnPress on November 3, 2026. See [the functionality audit](LEARNPRESS_FEATURE_AUDIT.md) for documented gaps, core/add-on distinctions, and proposed priorities. The baseline additions below are planning recommendations; expanded scope needs a fresh estimate.

## 1. Product objective

Build a learning management system inspired by LearnPress, with a public website, student learning area, instructor course builder, and administration dashboard. Use Next.js with TypeScript for the frontend and server application, and PostgreSQL for persistent data. `psql` is the command-line client used to inspect and administer PostgreSQL.

LearnPress provides the reference for course creation, student management, progress tracking, and course sales; this project will implement its own application and database. See the [LearnPress documentation](https://learnpresslms.com/docs/learnpress/).

## 2. Working assumptions

- One academy operating one website; multiple instructors can contribute courses.
- Responsive English-language website for desktop, tablet, and mobile browsers.
- Free enrollment ships first. Paid enrollment is a separate commercial release milestone.
- Course material consists of text, hosted video, downloadable resources, and quizzes.
- The backend is a distinct server-side layer inside the Next.js project, deployed with the website. A separately deployed API is not required for the initial release.
- No existing WordPress data migration, native mobile app, instructor payouts, live classes, or multi-organization tenancy in the initial scope.
- Hosting, payment provider, currency, email provider, and branding remain configuration decisions before their respective implementation milestones.

## 3. Users and permissions

| Role | Capabilities |
| --- | --- |
| Visitor | Browse published courses, search and filter, view course details and permitted previews, register |
| Student | Enroll, access authorized content, resume lessons, take quizzes, view personal progress |
| Instructor | Create and edit assigned courses, organize curriculum, write quizzes, submit for review, view enrolled-student progress for assigned courses |
| Administrator | Manage accounts and instructor roles, review and publish courses, manage enrollments and categories, inspect reports and audit records |

Users can have multiple roles. New registrations receive only the student role. Instructors cannot assign themselves admin rights or access another instructor's private course data.

## 4. Release scope

### Learning MVP

- Authentication: registration, email verification, sign-in, sign-out, password reset, and session management using a maintained authentication library or service.
- Public catalog: homepage, course search, category filters, pagination, course details, curriculum preview, instructor profile, and clear enrollment actions.
- Student dashboard: enrolled courses, progress indicators, resume-learning links, profile settings, and quiz results.
- Learning player: curriculum sidebar, text/video lesson display, protected resource access, manual lesson completion, and next/previous navigation.
- Course builder: course metadata, thumbnail, category, level, ordered sections and lessons, resource attachments, previews, and draft/review/published/archived states.
- Quizzes: single-choice, multiple-choice, true/false, and fill-in-the-blank questions; question points, pass score, attempt limit, optional time limit, saved answers, pagination, controlled review feedback, and server-side grading.
- Administration: course moderation, user management, manual enrollment/revocation, and basic enrollment/completion reports.
- Operational essentials: transactional email, structured error logging, database migrations, backup and restore procedures, and staging environment.

Baseline scope additions identified by the LearnPress review:

- Course policies: optional access duration, enrollment capacity, access after completion, retakes, and configurable course assessment.
- Authoring libraries: versioned question bank, lesson/quiz content bank, and independent draft duplication.
- Course details: requirements, target audience, key features, FAQs, tags, and featured courses.
- Instructor applications with administrator approval; explicit permissions for co-instructors.
- Administration settings for branding, course defaults, profile visibility, and event-based notification templates; audited progress recovery tools.

### Commercial release

- One-time course purchases through one selected payment provider.
- Hosted checkout, order history, verified payment webhooks, refunds, and explicit rules for revoking refunded access.
- Completion certificates with verification identifiers; issuance only after server-verified completion.
- Sales reporting and purchase confirmation emails.
- Scheduled sale prices, manual/offline payment records, and repurchase/renewal policies; account-required checkout initially.

### Later enhancements

Subscriptions, coupons, bundles, course reviews, wishlists, prerequisites, scheduled content release, assignments with manual grading, discussion forums, instructor payouts, live sessions, and advanced analytics. Prioritize these after observing actual student and instructor usage.

Also track gradebook CSV exports, course announcements, collections, random quizzes, sorting questions, standalone exams, SCORM/H5P, interactive content, course import/export, gamification, multilingual content, AI authoring, offline/external courses, open access, guest checkout, custom registration fields, and scheduled publishing. These are separate backlog items, not implied MVP commitments. See the audit for which are LearnPress add-ons.

## 5. Architecture and stack

| Layer | Planned implementation |
| --- | --- |
| Website | Next.js App Router, React, TypeScript, responsive Tailwind CSS styling |
| Backend | Next.js Route Handlers for HTTP endpoints; Server Actions for website form mutations; shared server-only services for business rules |
| Database | PostgreSQL with versioned migrations; Prisma as the proposed ORM |
| Authentication | Maintained library/service chosen during foundation work; secure cookie-based sessions and centralized authorization |
| Validation | Shared input schemas with validation repeated on the server |
| Media | Private object storage for resources; hosted video service for streaming; PostgreSQL stores metadata and storage keys |
| Background work | Durable jobs for email and certificate delivery, with retry and deduplication |
| Verification | Unit tests for business rules, PostgreSQL integration tests, and browser tests for critical workflows |
| Deployment | Node-compatible application hosting, managed PostgreSQL, object storage, separate staging and production configuration |

Next.js supports HTTP endpoints through its backend-for-frontend capabilities. This suits the proposed initial request/response API; durable background jobs and video processing belong outside request handlers. See the [Next.js backend guide](https://nextjs.org/docs/app/guides/backend-for-frontend).

```text
Browser: public website / student / instructor / admin
                         |
           Next.js pages, actions, and API routes
                         |
          Authorization + application services
                 /                 \
          PostgreSQL         Storage / video / email
                                   |
                           Durable background jobs
```

Server-rendered pages call the service layer directly. API routes and actions call the same services so authorization, grading, and enrollment rules stay consistent. Database credentials and private provider keys remain server-only.

Proposed structure:

```text
src/
  app/
    (public)/               # Home, catalog, course detail pages
    (auth)/                 # Login, registration, recovery
    (student)/dashboard/    # Student account and enrolled courses
    learn/[courseId]/       # Lesson player and quizzes
    instructor/             # Course builder and student reports
    admin/                  # Administration dashboard
    api/v1/                 # HTTP endpoints and payment webhooks
  components/               # Shared interface components
  server/
    auth/                   # Session and permission checks
    services/               # Courses, enrollments, grading, payments
    repositories/           # Database access
    jobs/                   # Background job handlers
  lib/                      # Shared schemas and utilities
prisma/                     # Schema, migrations, development seed
tests/                      # Business rules, integration, browser flows
docs/                       # Setup, API contract, deployment runbook
```

## 6. Database design

| Domain | Main tables |
| --- | --- |
| Identity | users, roles, user_roles, sessions, verification tokens as required by the auth provider |
| Catalog | courses, course_instructors, categories, course_categories |
| Curriculum | course_revisions, sections, curriculum_items, lessons, lesson_assets |
| Assessments | quizzes, quiz_questions, questions, question_revisions, question_options, accepted_blank_answers, quiz_attempts, attempt_answers |
| Learning | enrollments, enrollment_runs, lesson_progress, course_completions |
| Commerce | orders, order_items, payments, refunds, processed_webhook_events |
| Operations | assets, audit_logs, outbox_jobs, academy_settings, notification_templates, notification_preferences, notification_deliveries, instructor_applications |
| Certificates | certificates |

- Use foreign keys, timestamps, unique course slugs, and indexes for common catalog, enrollment, and reporting queries.
- Each curriculum item references exactly one lesson or quiz and has a stable position within its section.
- Enforce one enrollment per student/course, with separate learning runs for course retakes. Keep one progress record per run/lesson and preserve historical results; retries must not duplicate completion records.
- Published curriculum revisions are immutable. Editing creates a draft revision; enrolled students retain a consistent revision until an explicit upgrade policy is implemented.
- Quiz attempts reference an immutable quiz revision, preserving questions, grading rules, and scores after later edits.
- The default completion rule requires all required lessons and quizzes to be completed/passed. Persist configurable assessment modes and thresholds with course revisions; distinguish finished from passed/failed. Watching a video is not independently verified in the MVP.
- Persist access dates and policies; optional capacity limits require atomic checks. Expiry/revocation blocks learning without deleting historical progress.
- Persist quiz start time, expiration, and submission state on the server. Grade multi-select questions using exact-set matching for the MVP, with no partial credit.
- Store money as integer minor units with an explicit currency. Preserve the purchased price in order items.
- Process payment events transactionally and deduplicate by provider event ID. Create access only after trusted payment confirmation.
- Archive published courses with learning history; avoid deleting records needed by enrolled students or payment records.

## 7. Page and API map

| Area | Main routes |
| --- | --- |
| Public | `/`, `/courses`, `/courses/[slug]`, `/instructors/[slug]` |
| Account | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/settings` |
| Student | `/dashboard`, `/dashboard/courses`, `/learn/[courseId]/[itemId]` |
| Instructor | `/instructor`, `/instructor/courses`, `/instructor/courses/[id]/edit`, `/instructor/courses/[id]/students` |
| Admin | `/admin`, `/admin/users`, `/admin/courses`, `/admin/enrollments`, `/admin/reports` |
| Commerce | `/checkout/[courseId]`, `/dashboard/orders`, `/certificates/[verificationId]` |

Representative backend endpoints:

- `GET /api/v1/courses` and `GET /api/v1/courses/[id]`: paginated, published catalog data.
- `POST /api/v1/courses` and `PATCH /api/v1/courses/[id]`: authorized course authoring.
- `POST /api/v1/courses/[id]/submit` and `/publish`: controlled review transitions.
- `POST /api/v1/courses/[id]/enroll`: idempotent free-course enrollment.
- `PUT /api/v1/lessons/[id]/progress`: authorized progress updates.
- `POST /api/v1/quizzes/[id]/attempts`: check access and attempt limits, start attempt.
- `POST /api/v1/attempts/[id]/submit`: validate ownership, deadline, and submission state; grade on the server.
- `POST /api/v1/assets/upload-url`: validate instructor access, file type, and size before upload.
- `POST /api/v1/checkout` and `/webhooks/payments`: commercial release only.

Define request/response schemas, validation errors, pagination, and permission requirements before implementing each endpoint. Authentication routes follow the selected provider's integration.

## 8. Security and access rules

- Check authentication, role, course ownership, and active enrollment at the server data boundary; hidden buttons and page redirects are insufficient authorization. Follow the [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication).
- Public endpoints expose only published metadata and explicit previews. Never include answer keys in active quiz responses; disclose post-attempt feedback only under the configured review policy and ownership checks.
- Keep personalized responses out of shared caches. Validate enrollment before issuing short-lived resource links.
- Use secure session cookies, the chosen framework/library's CSRF protections, rate limits, and server-side input validation.
- Sanitize authored rich text, restrict embedded video sources, and enforce upload size/type controls.
- Verify webhook signatures; handle duplicate and out-of-order payment events without granting incorrect access.
- Log privileged changes and failed operational jobs without storing passwords, tokens, or sensitive payment details.
- Use least-privilege database credentials. PostgreSQL row security may be added as defense in depth after explicitly designing database roles and request identity propagation; it is not a substitute for service authorization. See [PostgreSQL row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

## 9. Implementation milestones

Planning estimate for one experienced full-time developer: approximately 9–13 weeks for the learning MVP, followed by 2–3 weeks for the commercial release. This assumes content is supplied, one locale, hosted video, and no migration. Re-estimate after the foundation milestone.

Estimate qualification after the functionality audit: these ranges describe the original narrower scope. Re-estimate before implementation if the proposed baseline and commerce additions are included; full LearnPress add-on parity is outside these ranges.

| Phase | Estimate | Work and exit criteria |
| --- | --- | --- |
| 1. Product and interface | 1 week | Confirm scope and branding; wireframe catalog, learning player, builder, and admin; document completion and publishing rules |
| 2. Foundation | 1–2 weeks | Scaffold Next.js; local PostgreSQL; schema/migrations; authentication; roles; CI; staging. Verify role restrictions with seeded accounts |
| 3. Course authoring | 2 weeks | Course builder, curriculum ordering, quiz editor, media access, review/publish lifecycle. Admin can publish a complete sample course |
| 4. Catalog and learning | 2–3 weeks | Search/filter, detail pages, enrollment, learning player, progress, student dashboard. Student can resume an enrolled course across sessions |
| 5. Assessments and reporting | 1–2 weeks | Server grading, timing, attempt limits, completion rules, instructor/admin reports. Completion agrees with lesson and quiz records |
| 6. Launch readiness | 2 weeks | Authorization and browser tests, accessibility, performance, error states, backups, restore drill, monitoring, deployment runbook. Launch criteria pass |
| 7. Commercial release | 2–3 weeks | Provider selection, checkout, payments/refunds, certificates, sales reports. Sandbox purchase and refund flows pass before enabling live payments |

Implement one complete course journey early: instructor creates draft -> admin publishes -> student enrolls -> student completes a lesson -> student passes quiz -> dashboard records completion.

## 10. Verification and launch criteria

- A visitor can browse and search published courses on mobile and desktop.
- A student can register, verify email, enroll, resume lessons, and complete a course across separate sessions.
- A student cannot fetch private content or another student's progress through direct API requests.
- An instructor cannot edit unassigned courses; only authorized admins can grant roles and publish courses.
- Draft content never appears in public/student payloads. Answer keys never appear during active attempts; authorized post-attempt feedback follows the configured release policy.
- Automated tests cover duplicate enrollment, repeated progress updates, quiz timeout, attempt limits, repeated/concurrent submission, and revision consistency.
- Browser tests cover the complete instructor/admin/student journey and relevant empty, loading, and failure states.
- Core screens support keyboard navigation, readable contrast, labels, error messages, and responsive layouts.
- Agree on expected traffic and a representative dataset during discovery; measure catalog and learning flows under that load before release.
- CI passes lint, type checks, application build, and relevant tests. Migrations work on staging and have a recovery procedure.
- Backups exist, restoration has been demonstrated, and application errors and failed jobs are observable.
- Before commerce launch, test verified payments, rejected payments, duplicate/out-of-order webhooks, refunds, access revocation, and duplicate certificate issuance.
- For the expanded baseline, verify access expiration, concurrent capacity enforcement, retakes with preserved history, configurable assessment, fill-in-the-blank matching, question-bank version isolation, feedback release, and audited progress resets.

## 11. First implementation backlog

1. Confirm the initial branding, course structure, free-first release assumption, and baseline additions in the LearnPress functionality audit; revise estimates accordingly.
2. Select compatible supported dependencies and record pinned versions in the lockfile.
3. Scaffold the application, development PostgreSQL service, environment example, and setup documentation.
4. Create the identity, catalog, curriculum, enrollment, and assessment migrations.
5. Configure authentication and shared permission helpers.
6. Add development seed data for admin, instructor, student, and a representative course.
7. Build the public layout and role-specific dashboard shells.
8. Complete the first end-to-end course journey before expanding reporting or commerce.

Implementation began November 3, 2026. See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for the first working local release and remaining milestones, and [README.md](README.md) for setup. This plan describes the target scope; features listed here are not automatically implemented.
