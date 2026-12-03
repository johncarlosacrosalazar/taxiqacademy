# LearnPress functionality audit

Reviewed November 3, 2026 against the original theAcademy project plan and official LearnPress documentation. This is a documented feature comparison, not a test of a running LearnPress installation. Core and add-on capabilities are distinguished below; a custom Next.js application needs its own implementations or compatible service integrations.

## Findings

The original plan supports the basic course journey but does not provide full LearnPress parity. Several features were genuinely missing; others were already deferred or described too broadly to implement consistently.

Priority labels are recommendations for planning: **Baseline** belongs in the next scope review; **Commerce** belongs in the paid release; **Later** is an explicit backlog item. They do not imply that every LearnPress extension must ship in the MVP.

## Core capability gaps

| Capability | Original plan | Recommended treatment |
| --- | --- | --- |
| Enrollment duration, expiry, capacity, and access after completion | Missing | Baseline: explicit course access policy |
| Course retakes | Only quiz retakes covered | Baseline: separate learning runs and attempt history |
| Repurchase and preserving/resetting progress | Missing | Commerce: renewal rules separate from purchases |
| Configurable course assessment | One fixed completion rule | Baseline: selectable evaluation mode and pass condition |
| Course metadata | Generic metadata | Baseline: requirements, audience, key features, FAQs, tags, featured status |
| Scheduled publishing | Missing | Later: distinguish publishing time from lesson release schedules |
| Sale pricing and schedules | One price implied | Commerce: regular/sale prices and promotion windows |
| Offline courses and external enrollment links | Missing | Later: alternative course delivery modes |
| Open access without enrollment | Previews only | Later: explicit open-course mode |

The [course guide](https://learnpresslms.com/docs/learnpress/admin-guide/courses/) documents access controls, retakes, repurchase, capacity, and alternative course modes. The [instructor guide](https://learnpresslms.com/docs/learnpress/instructor-guide/) also documents assessment selection and scheduled sale prices; the [FAQ](https://learnpresslms.com/docs/learnpress/faqs/) identifies additional course information fields. These are distinct from lesson previews and quiz attempt limits.

| Assessment and authoring capability | Original plan | Recommended treatment |
| --- | --- | --- |
| Fill-in-the-blank questions | Missing fourth core question type | Baseline: accepted answers and deterministic matching rules |
| Per-question points, hints, explanations | Unspecified | Baseline: authoring fields and controlled feedback |
| Negative marking | Missing | Later: optional, clearly displayed scoring policy |
| Quiz review and correct-answer visibility | Answer disclosure prohibited everywhere | Baseline: protect active attempts; allow configured post-attempt feedback |
| Quiz pagination | Missing | Baseline: navigation and saved answers across pages |
| Question bank | Questions tied implicitly to quizzes | Baseline: owned, versioned questions selected into quizzes |
| Lesson/quiz content bank | Inline authoring only | Baseline: library selection and independent draft copies |

Sources: [quiz guide](https://learnpresslms.com/docs/learnpress/admin-guide/quiz/), [question guide](https://learnpresslms.com/docs/learnpress/admin-guide/question/), and [frontend quiz documentation](https://learnpresslms.com/docs/frontend-editor-add-on-for-learnpress/quizzes/). LearnPress's course guide describes restrictions on assigning existing content; theAcademy's independent-copy approach is a proposed design, not a claim that LearnPress allows unrestricted shared editing.

| Administration capability | Original plan | Recommended treatment |
| --- | --- | --- |
| Instructor applications and approval | Admin role assignment only | Baseline: apply, review, approve/reject |
| Email controls | Generic transactional email | Baseline: event/recipient settings, templates, delivery status |
| Academy-wide settings | Environment configuration only | Baseline: branding, course defaults, profile visibility, locale/timezone and currency display |
| Progress recovery tools | Manual enrollment only | Baseline: audited lesson/quiz reset and new course run |
| Manual/offline payment | Missing | Commerce: recorded pending order and verified staff confirmation |
| Guest checkout | Missing | Later: define account claiming and ownership before enabling |
| Custom registration fields | Missing | Later: configurable profile fields |

Sources: [instructor onboarding](https://learnpresslms.com/blog/how-instructor-feature-works-in-learnpress-and-eduma/), [settings guide](https://learnpresslms.com/blog/learnpress-settings/), and [administration tools](https://learnpresslms.com/docs/learnpress/admin-guide/tools/). The [changelog](https://learnpresslms.com/changelog/) notes changes to reset tools, so theAcademy should specify its intended behavior rather than copy old menu instructions.

## Add-on coverage

These are extensions/integrations in LearnPress, rather than a universal core feature set. Source: [official add-on catalog](https://learnpresslms.com/add-ons/).

| Capability | Coverage in original plan | Recommendation |
| --- | --- | --- |
| Frontend editor | Covered | Keep |
| Co-instructors | Database implied collaboration | Define assignment permissions |
| Gradebook with CSV export | Basic reports only | Add after baseline |
| Announcements | Missing | Add course notices and opt-in email |
| Certificates | Planned | Specify templates and issuance rules |
| Reviews, wishlists, prerequisites, content drip | Deferred | Keep explicit backlog |
| Assignments, live classes, commissions | Deferred | Keep explicit backlog |
| Memberships, subscriptions, upsells | Partial/deferred | Separate commerce milestones |
| Collections | Missing | Add curated course groups |
| Random quizzes, sorting questions, standalone exams | Missing | Assessment extensions |
| SCORM, H5P, interactive blocks | Missing | Separate compatibility projects |
| Chat, community, gamification | Partial/missing | Later engagement features |
| Multilingual content, mobile app | Excluded/missing | Later channels/locales |
| Backup/migration | Operational backups only | Distinguish portable course import/export |
| Additional payment integrations | One provider | Add only when needed |

WordPress-specific integrations such as WooCommerce, WPML, BuddyPress, and bbPress do not install directly into Next.js. Plan equivalent business capabilities or deliberate external integrations. AI-assisted authoring is also advertised on the [LearnPress feature page](https://learnpresslms.com/key-features/); keep it optional.

## Proposed theAcademy behavior

The following are implementation recommendations, not assertions about LearnPress defaults.

1. **Access:** lifetime access by default; optional duration from enrollment; access retained after completion unless explicitly restricted. Expiration prevents new learning activity without deleting grades. Check access for downloads and quiz submission as well as page rendering.
2. **Capacity:** unlimited by default; enforce limits atomically. When commerce is enabled, reserve seats during checkout and release expired reservations.
3. **Course runs:** one student/course enrollment represents entitlement; each retake creates a new run. Preserve previous results and certificates. Admin resets record a reason and invalidate affected derived completion records.
4. **Evaluation:** default to all required lessons plus required quizzes passed. Add lessons-only, a designated final quiz, and a weighted quiz aggregate as explicit theAcademy modes. Keep finished/passed/failed distinct. Freeze mode and thresholds with each course revision.
5. **Quiz delivery:** save answers on the server; refresh does not restart the timer. Persist selected question revisions and ordering at attempt creation. Enforce time and attempt limits server-side.
6. **Feedback:** default to score-only until attempts are exhausted. Allow instructors to release explanations/correct answers after final submission, after all attempts, or never. No answer keys in active-attempt responses.
7. **Question matching:** fill-in-the-blank answers use author-defined accepted strings, trimming, and explicit case sensitivity. No fuzzy grading in the baseline. Configure question points; retain exact-set scoring for multiple-choice questions.
8. **Libraries:** snapshot content into a published revision; editing a bank question cannot change a submitted grade. Draft duplication creates independent content rather than hidden cross-course updates.
9. **Operations:** separate branding/settings from secret credentials. Add event-based enrollment/completion/course-review notifications, retry handling, and deduplication. Course announcements remain a separate feature.
10. **Commerce:** distinguish order, payment, refund, entitlement, and course run. Manual confirmation must record the operator and reason. Repurchase either extends access or opens a new run under an explicit policy.

## Implementation impact

- Add `enrollment_runs`; move lesson progress, quiz attempts, and completions under a run. Keep the unique student/course enrollment constraint.
- Add access-policy and assessment-policy fields to immutable course revisions; persist granted access dates and policy snapshots on enrollments/runs.
- Add question revisions and quiz-question joins, accepted blank answers, feedback policy, question points, and server-saved attempt answers.
- Add instructor applications, course tags/FAQs, academy settings, notification templates/preferences/delivery records, and administrative reset events.
- Extend instructor authoring screens with policy settings and banks; add application review, settings, and scoped recovery tools to administration.
- Add tests for concurrent last-seat enrollment, access expiration, retakes preserving history, delayed feedback, weighted grading, bank edits, and reset/recalculation behavior.

The original 9–13 week learning-MVP estimate applies only to its earlier narrower scope. Re-estimate the expanded baseline after choosing the exact policy options; do not treat all extension parity as a small addition to that estimate.

## Recommended release boundary

Build the course journey first with the revised data model. Include access policies, course runs, four basic question types, versioned libraries, configurable assessment, instructor applications, and operational settings in the baseline scope review. Add gradebook exports and announcements next. Keep specialized standards support, standalone exams, marketplaces, communities, and mobile apps as separately estimated projects.

Full LearnPress ecosystem parity is not yet a committed release target. Features deliberately excluded include fabricated enrollment counts; actual counts should be used. The audit records omissions so they can be prioritized rather than silently forgotten.
