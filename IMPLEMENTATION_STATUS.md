# Implementation status

Updated November 3, 2026. This is the first working local implementation; it is not a declaration of complete LearnPress parity or production readiness.

## Implemented

- Next.js 16 / React 19 / TypeScript frontend and backend API.
- PostgreSQL 18 local development cluster, Prisma 7 migrations, seed data, repeatable startup scripts.
- Better Auth registration, verification, login/logout, reset password, and secure session integration; local email sink and configurable HTTP mail adapter.
- Student/instructor/admin authorization enforced in server handlers and services.
- Public homepage, searchable/filterable/paginated catalog, course details, public text previews, responsive styles, and account settings.
- Course editor: ordered activities/sections, text, allowlisted video embeds, outcomes, audience, requirements, course policies, quiz authoring, independent content duplication.
- Course builder workspace with section navigation, collapsed activity editors, review checklist, unsaved-change indicator, and save-and-submit action. Versioned settings include course language, tags, FAQs, featured badges, and enrollment availability.
- Draft/review/publish/archive lifecycle and immutable published curriculum snapshots.
- Personal lesson/quiz content library with independent imports.
- Free enrollment, capacity and expiry checks, idempotent enrollment/progress, course runs and retakes.
- Four core quiz types, point weighting, exact-set multiple-choice scoring, configurable blank matching, server deadlines, saved answers, attempt limits, feedback visibility.
- Default required-item completion, lessons-only completion, weighted quiz-average completion, and selected final-quiz assessment with a course passing threshold.
- Student dashboard, lesson player, progress reporting, instructor student table, admin overview and activity log.
- Paginated admin progress/grade report with learner search, course/completion filters, lesson and quiz details, completion dates, and separate retake history. Final grades use point-weighted best required-quiz scores at completion; instructor reports use the same calculation.
- Instructor application review; manual enrollment, access restoration/revocation, fresh course runs, instructor role changes.
- Three sample courses and three development accounts with generated credentials.

## Still required for the expanded learning MVP

- Independent versioned question bank, question hints, explicit finished/failed workflow, and richer per-item progress recovery.
- Protected resource uploads/downloads and media storage integration; current video support uses external embed URLs.
- Co-instructor assignment, configurable categories, featured-course sorting/filtering, and broader course search facets. Tags and featured badges currently display on course pages/cards; they do not change catalog ranking.
- Academy-wide settings, notification preferences/templates, enrollment/completion email events, durable retrying jobs and delivery monitoring.
- Pagination for remaining admin management tables and gradebook export. The progress/grade report has pagination; other management tables are limited to 200 recent records and activity to 50. Dashboard summary counts cover all records.
- Full browser, keyboard, responsive, accessibility, performance and load verification; the initial browser review was blocked by tooling.
- Staging/production deployment, least-privilege production database roles, backup restoration drill, monitoring, per-application API abuse controls, and operational runbooks.

## Commercial and later phases

Payments, orders, refunds, renewals, pricing schedules, certificates, subscriptions, discounts, announcements, reviews, wishlists, prerequisite/drip rules, assignments, SCORM/H5P, live classes, communities, translations, mobile apps, and instructor payouts remain unimplemented. No checkout or payment collection is exposed.

## Validation record

- TypeScript and production build verified during implementation.
- Unit tests exercise scoring, completion rules, and curriculum validation.
- Integration tests exercise the instructor -> administrator -> student workflow against real PostgreSQL through the HTTP API.
- Visual/browser verification incomplete: browser-host access failed. A subsequent native Chrome attempt failed with stale window/element errors before the local editor could be inspected.

## Recommended next milestone

Finish the remaining learning-MVP capabilities and browser verification before configuring a staging deployment. Choose object storage and email delivery providers before implementing those integrations. Re-estimate commerce separately after the payment provider and currency are chosen.
