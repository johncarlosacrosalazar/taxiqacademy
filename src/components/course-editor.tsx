"use client";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  SlidersHorizontal,
  FileText,
  ListTree,
  Check,
  Circle,
  Save,
  ChevronDown,
  ArrowDown,
  Send,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "./actions";
import { ContentLibrary, SaveToLibrary } from "./content-library";
import {
  courseSchema,
  type CourseInput,
  type Item,
  type Question,
} from "@/lib/curriculum";
import { readCourseSettings } from "@/lib/course-settings";
import { CourseInformation } from "./course-information";
import { CourseDetailsSettings } from "./course-details-settings";
import "./course-editor.css";
const editorSections = [
  {
    id: "overview",
    label: "Overview",
    detail: "Introduce your course",
    icon: FileText,
  },
  {
    id: "curriculum",
    label: "Curriculum",
    detail: "Lessons & quizzes",
    icon: ListTree,
  },
  {
    id: "access",
    label: "Access & enrollment",
    detail: "Availability & retakes",
    icon: SlidersHorizontal,
  },
  {
    id: "assessment",
    label: "Assessment",
    detail: "Completion & grades",
    icon: ClipboardCheck,
  },
  {
    id: "details",
    label: "Course details",
    detail: "Course information & FAQs",
    icon: BookOpen,
  },
] as const;
type EditorSection = (typeof editorSections)[number]["id"];
const newQuestion = (): Question => ({
  id: crypto.randomUUID(),
  prompt: "",
  type: "SINGLE",
  options: ["Option A", "Option B"],
  answers: ["Option A"],
  points: 1,
  explanation: "",
  caseSensitive: false,
});
const newItem = (type: "LESSON" | "QUIZ"): Item => ({
  id: crypto.randomUUID(),
  type,
  title: "",
  section: "Getting started",
  content: "",
  videoUrl: "",
  preview: false,
  required: true,
  minutes: 10,
  questions: type === "QUIZ" ? [newQuestion()] : [],
  attemptLimit: 3,
  timeLimit: 0,
  passPercent: 70,
  feedback: "AFTER_LAST",
});
const initial: CourseInput = {
  title: "",
  summary: "",
  description: "",
  category: "Development",
  level: "Beginner",
  color: "sage",
  duration: "2 hours",
  requirements: "",
  audience: "",
  outcomes: [],
  curriculum: [],
  accessDays: null,
  capacity: null,
  retakeLimit: 0,
  evaluation: "ALL_REQUIRED",
  passPercent: 70,
  settings: readCourseSettings(),
};
export function CourseEditor({
  courseId,
  value,
  locked = false,
}: {
  courseId?: string;
  value?: CourseInput;
  locked?: boolean;
}) {
  const [course, setCourse] = useState<CourseInput>(value ?? initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [section, setSection] = useState<EditorSection>("overview");
  const [expandedItem, setExpandedItem] = useState("");
  const [baseline, setBaseline] = useState(JSON.stringify(value ?? initial));
  const [saved, setSaved] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const savedCourseId = useRef(courseId);
  const dirty = JSON.stringify(course) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const router = useRouter();
  const field = <K extends keyof CourseInput>(key: K, val: CourseInput[K]) =>
    setCourse((c) => ({ ...c, [key]: val }));
  const itemField = <K extends keyof Item>(
    index: number,
    key: K,
    val: Item[K],
  ) =>
    setCourse((c) => ({
      ...c,
      curriculum: c.curriculum.map((i, n) =>
        n === index ? { ...i, [key]: val } : i,
      ),
    }));
  const questionField = <K extends keyof Question>(
    i: number,
    q: number,
    key: K,
    val: Question[K],
  ) =>
    itemField(
      i,
      "questions",
      course.curriculum[i].questions.map((question, n) =>
        n === q ? { ...question, [key]: val } : question,
      ),
    );
  const addItem = (type: "LESSON" | "QUIZ") => {
    const item = newItem(type);
    item.section = course.curriculum.at(-1)?.section ?? "Getting started";
    field("curriculum", [...course.curriculum, item]);
    setExpandedItem(item.id);
  };
  const lessonCount = course.curriculum.filter(
    (i) => i.type === "LESSON",
  ).length;
  const quizCount = course.curriculum.filter((i) => i.type === "QUIZ").length;
  const checklist = [
    {
      label: "Title & introduction",
      done:
        course.title.trim().length >= 5 && course.summary.trim().length >= 10,
    },
    {
      label: "Learning activities",
      done:
        course.curriculum.length > 0 &&
        course.curriculum.every((i) => i.title.trim()),
    },
    {
      label: "Passing rule configured",
      done:
        course.evaluation === "FINAL_QUIZ"
          ? course.curriculum.some(
              (i) =>
                i.id === course.settings.finalQuizId &&
                i.type === "QUIZ" &&
                i.required,
            )
          : course.evaluation === "LESSONS_ONLY"
            ? course.curriculum.some((i) => i.type === "LESSON" && i.required)
            : course.evaluation === "QUIZ_AVERAGE"
              ? course.curriculum.some((i) => i.type === "QUIZ" && i.required)
              : course.curriculum.some((i) => i.required),
    },
  ];
  return (
    <form
      className="course-editor"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        const parsed = courseSchema.safeParse({
          ...course,
          outcomes: course.outcomes.map((o) => o.trim()).filter(Boolean),
          settings: {
            ...course.settings,
            tags: [
              ...new Set(
                course.settings.tags.map((t) => t.trim()).filter(Boolean),
              ),
            ],
          },
        });
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const key = issue.path[0];
          setSection(
            key === "curriculum" || key === undefined
              ? "curriculum"
              : key === "settings"
                ? issue.path[1] === "finalQuizId"
                  ? "assessment"
                  : issue.path[1] === "priceCents"
                    ? "access"
                    : "details"
                : ["evaluation", "passPercent"].includes(String(key))
                  ? "assessment"
                  : ["capacity", "accessDays", "retakeLimit"].includes(
                        String(key),
                      )
                    ? "access"
                    : "overview",
          );
          if (key === "curriculum" && typeof issue.path[1] === "number")
            setExpandedItem(course.curriculum[issue.path[1]]?.id ?? "");
          setError(
            `${issue.path.join(" → ") || "Curriculum"}: ${issue.message}`,
          );
          return;
        }
        setBusy(true);
        const submitForReview =
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
          "review";
        try {
          const result = await api(
            savedCourseId.current
              ? `courses/${savedCourseId.current}`
              : "courses",
            parsed.data,
            savedCourseId.current ? "PATCH" : "POST",
          );
          savedCourseId.current = result.id;
          setBaseline(JSON.stringify(course));
          setSaved(true);
          if (submitForReview) await api(`courses/${result.id}/submit`, {});
          router.push(`/instructor/courses/${result.id}/edit?saved=1`);
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="course-editor-topbar">
        <div className="editor-save-state" role="status">
          <span className={dirty ? "is-dirty" : ""} />
          {locked
            ? "In review · editing paused"
            : busy
              ? "Saving your course…"
              : dirty
                ? "Unsaved changes"
                : saved
                  ? "All changes saved"
                  : courseId
                    ? "Saved course"
                    : "New course"}
        </div>
        <div className="row">
          <button
            type="submit"
            className="outline-button small-button"
            disabled={busy || locked}
          >
            <Save size={16} /> Save draft
          </button>
          <button
            type="submit"
            value="review"
            className="button small-button"
            disabled={busy || locked}
          >
            <Send size={15} /> Save & submit
          </button>
        </div>
      </div>
      {error && (
        <div
          className="error editor-error"
          role="alert"
          tabIndex={-1}
          ref={errorRef}
        >
          {error}
        </div>
      )}
      <div className="course-editor-layout">
        <aside className="course-editor-sidebar">
          <p className="eyebrow">COURSE BUILDER</p>
          <nav aria-label="Course editor sections">
            {editorSections.map(({ id, label, detail, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={section === id ? "page" : undefined}
                aria-controls={`editor-${id}`}
                onClick={() => setSection(id)}
              >
                <Icon size={19} />
                <span>
                  <strong>{label}</strong>
                  <small>{detail}</small>
                </span>
                {id === "curriculum" && <em>{course.curriculum.length}</em>}
              </button>
            ))}
          </nav>
          <div className="editor-checklist">
            <h3>Ready for review?</h3>
            {checklist.map((c) => (
              <p key={c.label}>
                {c.done ? <Check size={15} /> : <Circle size={15} />} {c.label}
              </p>
            ))}
            <small>
              Save & submit sends this version to an administrator for review.
            </small>
          </div>
          <div className="editor-course-snapshot">
            <span className={`tag ${course.color}`}>{course.category}</span>
            <h3>{course.title || "Your next great course"}</h3>
            <p>
              {lessonCount} lessons · {quizCount} quizzes
            </p>
            <small>
              {course.settings.enrollmentOpen
                ? "Open enrollment"
                : "Enrollment closed"}{" "}
              ·{" "}
              {course.accessDays
                ? `${course.accessDays} days access`
                : "Lifetime access"}
            </small>
          </div>
        </aside>
        <fieldset
          className="course-editor-content"
          disabled={busy || locked}
          style={{ border: 0, padding: 0, margin: 0 }}
        >
          {locked && (
            <p className="notice">
              This revision is awaiting administrator review. Editing is paused
              until it is returned or published.
            </p>
          )}
          <section
            className="panel"
            id="editor-overview"
            hidden={section !== "overview"}
          >
            <div className="editor-section-heading">
              <span className="editor-section-icon">
                <FileText size={22} />
              </span>
              <div>
                <p className="eyebrow">01 / THE BIG PICTURE</p>
                <h2>Course overview</h2>
                <p>Give learners a clear reason to join.</p>
              </div>
            </div>
            <div className="form-grid">
              <label className="span-two">
                Course title
                <input
                  required
                  minLength={5}
                  maxLength={150}
                  value={course.title}
                  onChange={(e) => field("title", e.target.value)}
                  placeholder="Give your course a clear, welcoming title"
                />
              </label>
              <label className="span-two">
                Short introduction
                <textarea
                  required
                  minLength={10}
                  maxLength={300}
                  value={course.summary}
                  onChange={(e) => field("summary", e.target.value)}
                />
              </label>
              <label className="span-two">
                About this course
                <textarea
                  value={course.description}
                  onChange={(e) => field("description", e.target.value)}
                />
              </label>
              <label>
                Category
                <input
                  list="course-category-suggestions"
                  maxLength={60}
                  required
                  value={course.category}
                  onChange={(e) => field("category", e.target.value)}
                />
                <datalist id="course-category-suggestions">
                  {["Development", "Design", "Business"].map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label>
                Level
                <select
                  value={course.level}
                  onChange={(e) =>
                    field("level", e.target.value as CourseInput["level"])
                  }
                >
                  {["Beginner", "Intermediate", "Advanced"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Estimated learning time
                <input
                  value={course.duration}
                  onChange={(e) => field("duration", e.target.value)}
                />
              </label>
              <label>
                Course artwork
                <select
                  value={course.color}
                  onChange={(e) =>
                    field("color", e.target.value as CourseInput["color"])
                  }
                >
                  {["sage", "peach", "lavender", "blue"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Who is this for?
                <textarea
                  value={course.audience}
                  onChange={(e) => field("audience", e.target.value)}
                />
              </label>
              <label>
                Requirements
                <textarea
                  value={course.requirements}
                  onChange={(e) => field("requirements", e.target.value)}
                />
              </label>
              <label className="span-two">
                Learning outcomes (one per line)
                <textarea
                  value={course.outcomes.join("\n")}
                  onChange={(e) =>
                    field("outcomes", e.target.value.split("\n"))
                  }
                />
              </label>
            </div>
          </section>
          <section
            className="panel"
            id="editor-access"
            hidden={section !== "access"}
          >
            <div className="editor-section-heading">
              <span className="editor-section-icon">
                <SlidersHorizontal size={22} />
              </span>
              <div>
                <p className="eyebrow">03 / AVAILABILITY</p>
                <h2>Access & enrollment</h2>
                <p>Choose how learners join and how long they can learn.</p>
              </div>
            </div>
            <label className="editor-toggle">
              <span>
                <strong>Accept new enrollments</strong>
                <small>
                  When closed, enrolled learners keep their existing access.
                </small>
              </span>
              <input
                type="checkbox"
                checked={course.settings.enrollmentOpen}
                onChange={(e) =>
                  field("settings", {
                    ...course.settings,
                    enrollmentOpen: e.target.checked,
                  })
                }
              />
            </label>
            <div className="form-grid">
              <label>
                Course price (USD)
                <input
                  type="number"
                  min={0}
                  max={999999.99}
                  step="0.01"
                  defaultValue={(course.settings.priceCents / 100).toFixed(2)}
                  onChange={(e) =>
                    field("settings", {
                      ...course.settings,
                      priceCents: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
                <small>
                  Use $0 for free enrollment or at least $0.50 for paid
                  enrollment.
                </small>
              </label>
              <label>
                Access duration in days (blank for lifetime)
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={course.accessDays ?? ""}
                  onChange={(e) =>
                    field(
                      "accessDays",
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                />
              </label>
              <label>
                Enrollment capacity (blank for unlimited)
                <input
                  type="number"
                  min={1}
                  value={course.capacity ?? ""}
                  onChange={(e) =>
                    field(
                      "capacity",
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                />
              </label>
              <label>
                Additional course retakes
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={course.retakeLimit}
                  onChange={(e) => field("retakeLimit", Number(e.target.value))}
                />
              </label>
            </div>
            <div className="editor-hint">
              <BookOpen size={17} />
              <p>
                Courses are currently free. Access begins at enrollment, and
                each retake keeps its own progress and grade.
              </p>
            </div>
          </section>
          <section
            className="panel"
            id="editor-assessment"
            hidden={section !== "assessment"}
          >
            <div className="editor-section-heading">
              <span className="editor-section-icon">
                <ClipboardCheck size={22} />
              </span>
              <div>
                <p className="eyebrow">04 / LEARNING SUCCESS</p>
                <h2>Assessment</h2>
                <p>Define what completing this course means.</p>
              </div>
            </div>
            <div className="form-grid">
              <label>
                Course passing rule
                <select
                  value={course.evaluation}
                  onChange={(e) =>
                    field(
                      "evaluation",
                      e.target.value as CourseInput["evaluation"],
                    )
                  }
                >
                  <option value="ALL_REQUIRED">
                    Complete lessons and pass required quizzes
                  </option>
                  <option value="LESSONS_ONLY">
                    Complete required lessons
                  </option>
                  <option value="QUIZ_AVERAGE">
                    Weighted average of required quizzes
                  </option>
                  <option value="FINAL_QUIZ">
                    Score on a selected final quiz
                  </option>
                </select>
              </label>
              {(course.evaluation === "QUIZ_AVERAGE" ||
                course.evaluation === "FINAL_QUIZ") && (
                <label>
                  Course passing score (%)
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={course.passPercent}
                    onChange={(e) =>
                      field("passPercent", Number(e.target.value))
                    }
                  />
                </label>
              )}
              {course.evaluation === "FINAL_QUIZ" && (
                <label className="span-two">
                  Final assessment quiz
                  <select
                    value={course.settings.finalQuizId}
                    onChange={(e) =>
                      field("settings", {
                        ...course.settings,
                        finalQuizId: e.target.value,
                      })
                    }
                  >
                    <option value="">Select a required quiz</option>
                    {course.curriculum
                      .filter((i) => i.type === "QUIZ" && i.required)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.title || "Untitled quiz"}
                        </option>
                      ))}
                  </select>
                  <small>
                    Add a quiz in Curriculum and mark it required. Only this
                    quiz determines the course grade.
                  </small>
                </label>
              )}
            </div>
            <div className="editor-hint">
              <ClipboardCheck size={18} />
              <p>
                {course.evaluation === "ALL_REQUIRED"
                  ? "Learners must complete every required lesson and pass every required quiz. Final grades use the point-weighted best quiz scores."
                  : course.evaluation === "LESSONS_ONLY"
                    ? "Complete every required lesson. Quizzes do not affect completion and this course has no numeric final grade."
                    : course.evaluation === "FINAL_QUIZ"
                      ? "The best submitted score on the selected quiz must meet the course passing percentage. Other activities do not affect course completion. The quiz's own passing score still controls its individual result."
                      : "Every required quiz must be submitted. The best scores, weighted by question points, must meet the required average. Lessons do not affect completion."}
              </p>
            </div>
          </section>
          <section
            className="panel"
            id="editor-curriculum"
            hidden={section !== "curriculum"}
          >
            <div className="editor-section-heading">
              <span className="editor-section-icon">
                <ListTree size={22} />
              </span>
              <div>
                <p className="eyebrow">02 / THE LEARNING PATH</p>
                <h2>Curriculum</h2>
                <p>
                  {lessonCount} lessons · {quizCount} quizzes ·{" "}
                  {course.curriculum.reduce((n, i) => n + i.minutes, 0)} minutes
                </p>
              </div>
            </div>
            <p className="small muted">
              Add focused lessons and knowledge checks. Published revisions
              preserve your students’ learning history.
            </p>
            {!course.curriculum.length && (
              <div className="editor-empty">
                <ListTree size={28} />
                <h3>Build your first learning path</h3>
                <p>
                  Add a lesson to share an idea, then a quiz to check
                  understanding. Activities sharing a section name appear
                  together for learners.
                </p>
              </div>
            )}
            {course.curriculum.map((item, index) => (
              <div className="editor-item" key={item.id}>
                <details open={expandedItem === item.id}>
                  <summary
                    onClick={(e) => {
                      e.preventDefault();
                      setExpandedItem(expandedItem === item.id ? "" : item.id);
                    }}
                  >
                    <span className="editor-activity-icon">
                      {item.type === "QUIZ" ? (
                        <ClipboardCheck size={18} />
                      ) : (
                        <BookOpen size={18} />
                      )}
                    </span>
                    <span className="editor-activity-title">
                      <strong>
                        {index + 1}.{" "}
                        {item.title || `Untitled ${item.type.toLowerCase()}`}
                      </strong>
                      <small>
                        {item.section} · {item.minutes} min ·{" "}
                        {item.type === "QUIZ"
                          ? `${item.questions.length} questions`
                          : "Lesson"}
                        {course.evaluation === "FINAL_QUIZ" &&
                        course.settings.finalQuizId === item.id
                          ? " · Final assessment"
                          : ""}
                      </small>
                    </span>
                    <span className="editor-activity-required">
                      {item.required ? "Required" : "Optional"}
                    </span>
                    <ChevronDown size={16} />
                  </summary>
                  <div className="form-grid">
                    <label>
                      Activity title
                      <input
                        required
                        value={item.title}
                        onChange={(e) =>
                          itemField(index, "title", e.target.value)
                        }
                      />
                    </label>
                    <label>
                      Section
                      <input
                        required
                        value={item.section}
                        onChange={(e) =>
                          itemField(index, "section", e.target.value)
                        }
                      />
                    </label>
                    <label className="span-two">
                      {item.type === "LESSON"
                        ? "Lesson content"
                        : "Quiz introduction"}
                      <textarea
                        rows={5}
                        value={item.content}
                        onChange={(e) =>
                          itemField(index, "content", e.target.value)
                        }
                      />
                    </label>
                    {item.type === "LESSON" && (
                      <label className="span-two">
                        Video embed URL (optional)
                        <input
                          placeholder="https://www.youtube.com/embed/…"
                          value={item.videoUrl}
                          onChange={(e) =>
                            itemField(index, "videoUrl", e.target.value)
                          }
                        />
                      </label>
                    )}
                    <label>
                      Estimated minutes
                      <input
                        type="number"
                        min={1}
                        value={item.minutes}
                        onChange={(e) =>
                          itemField(index, "minutes", Number(e.target.value))
                        }
                      />
                    </label>
                    <div className="stack">
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={item.required}
                          onChange={(e) =>
                            itemField(index, "required", e.target.checked)
                          }
                        />
                        Required activity
                      </label>
                      {item.type === "LESSON" && (
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={item.preview}
                            onChange={(e) =>
                              itemField(index, "preview", e.target.checked)
                            }
                          />
                          Public text preview
                        </label>
                      )}
                    </div>
                  </div>
                  {item.type === "QUIZ" && (
                    <>
                      <div className="form-grid" style={{ marginTop: 20 }}>
                        <label>
                          Passing score (%)
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={item.passPercent}
                            onChange={(e) =>
                              itemField(
                                index,
                                "passPercent",
                                Number(e.target.value),
                              )
                            }
                          />
                        </label>
                        <label>
                          Total attempts allowed
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={item.attemptLimit}
                            onChange={(e) =>
                              itemField(
                                index,
                                "attemptLimit",
                                Number(e.target.value),
                              )
                            }
                          />
                        </label>
                        <label>
                          Time limit in minutes (0 = unlimited)
                          <input
                            type="number"
                            min={0}
                            max={300}
                            value={item.timeLimit}
                            onChange={(e) =>
                              itemField(
                                index,
                                "timeLimit",
                                Number(e.target.value),
                              )
                            }
                          />
                        </label>
                        <label>
                          Release correct answers
                          <select
                            value={item.feedback}
                            onChange={(e) =>
                              itemField(
                                index,
                                "feedback",
                                e.target.value as Item["feedback"],
                              )
                            }
                          >
                            <option value="AFTER_LAST">
                              After all attempts are used
                            </option>
                            <option value="AFTER_ATTEMPT">
                              After each submitted attempt
                            </option>
                            <option value="NEVER">Never</option>
                          </select>
                        </label>
                      </div>
                      {item.questions.map((q, qi) => (
                        <div className="editor-question" key={q.id}>
                          <div className="form-grid">
                            <label className="span-two">
                              Question {qi + 1}
                              <input
                                required
                                value={q.prompt}
                                onChange={(e) =>
                                  questionField(
                                    index,
                                    qi,
                                    "prompt",
                                    e.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              Question type
                              <select
                                value={q.type}
                                onChange={(e) => {
                                  const type = e.target
                                    .value as Question["type"];
                                  itemField(
                                    index,
                                    "questions",
                                    item.questions.map((old, n) =>
                                      n === qi
                                        ? {
                                            ...old,
                                            type,
                                            options:
                                              type === "TRUE_FALSE"
                                                ? ["True", "False"]
                                                : type === "BLANK"
                                                  ? []
                                                  : ["Option A", "Option B"],
                                            answers:
                                              type === "TRUE_FALSE"
                                                ? ["True"]
                                                : type === "BLANK"
                                                  ? ["Answer"]
                                                  : ["Option A"],
                                          }
                                        : old,
                                    ),
                                  );
                                }}
                              >
                                <option value="SINGLE">Single choice</option>
                                <option value="MULTIPLE">
                                  Multiple choice
                                </option>
                                <option value="TRUE_FALSE">True / false</option>
                                <option value="BLANK">Fill in the blank</option>
                              </select>
                            </label>
                            <label>
                              Points
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={q.points}
                                onChange={(e) =>
                                  questionField(
                                    index,
                                    qi,
                                    "points",
                                    Number(e.target.value),
                                  )
                                }
                              />
                            </label>
                            {q.type !== "BLANK" && (
                              <label>
                                Options (one per line)
                                <textarea
                                  value={q.options.join("\n")}
                                  onChange={(e) =>
                                    questionField(
                                      index,
                                      qi,
                                      "options",
                                      e.target.value.split("\n"),
                                    )
                                  }
                                />
                              </label>
                            )}
                            <label>
                              {q.type === "BLANK"
                                ? "Accepted answers (one per line)"
                                : "Correct answers (copy option text, one per line)"}
                              <textarea
                                value={q.answers.join("\n")}
                                onChange={(e) =>
                                  questionField(
                                    index,
                                    qi,
                                    "answers",
                                    e.target.value.split("\n"),
                                  )
                                }
                              />
                            </label>
                            <label className="span-two">
                              Answer explanation
                              <textarea
                                value={q.explanation}
                                onChange={(e) =>
                                  questionField(
                                    index,
                                    qi,
                                    "explanation",
                                    e.target.value,
                                  )
                                }
                              />
                            </label>
                            {q.type === "BLANK" && (
                              <label className="checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={q.caseSensitive}
                                  onChange={(e) =>
                                    questionField(
                                      index,
                                      qi,
                                      "caseSensitive",
                                      e.target.checked,
                                    )
                                  }
                                />
                                Case-sensitive answers
                              </label>
                            )}
                          </div>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              itemField(
                                index,
                                "questions",
                                item.questions.filter((_, n) => n !== qi),
                              )
                            }
                          >
                            Remove question
                          </button>
                        </div>
                      ))}
                      <button
                        className="outline-button small-button"
                        type="button"
                        onClick={() =>
                          itemField(index, "questions", [
                            ...item.questions,
                            newQuestion(),
                          ])
                        }
                      >
                        + Add question
                      </button>
                    </>
                  )}
                  <div className="row" style={{ marginTop: 18 }}>
                    <SaveToLibrary item={item} />
                    <button
                      type="button"
                      className="text-button"
                      disabled={!index}
                      onClick={() => {
                        const next = [...course.curriculum];
                        [next[index - 1], next[index]] = [
                          next[index],
                          next[index - 1],
                        ];
                        field("curriculum", next);
                      }}
                    >
                      ↑ Move up
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      disabled={index === course.curriculum.length - 1}
                      onClick={() => {
                        const next = [...course.curriculum];
                        [next[index], next[index + 1]] = [
                          next[index + 1],
                          next[index],
                        ];
                        field("curriculum", next);
                      }}
                    >
                      <ArrowDown size={13} /> Move down
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        field("curriculum", [
                          ...course.curriculum,
                          {
                            ...item,
                            id: crypto.randomUUID(),
                            title: `${item.title} (copy)`,
                            questions: item.questions.map((q) => ({
                              ...q,
                              id: crypto.randomUUID(),
                            })),
                          },
                        ])
                      }
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        if (
                          window.confirm("Remove this activity from the draft?")
                        )
                          field(
                            "curriculum",
                            course.curriculum.filter((_, n) => n !== index),
                          );
                      }}
                    >
                      Remove activity
                    </button>
                  </div>
                </details>
              </div>
            ))}
            <div className="row">
              <button
                className="outline-button"
                type="button"
                onClick={() => addItem("LESSON")}
              >
                + Add lesson
              </button>
              <button
                className="outline-button"
                type="button"
                onClick={() => addItem("QUIZ")}
              >
                + Add quiz
              </button>
            </div>
            <ContentLibrary
              onImport={(item) => {
                field("curriculum", [...course.curriculum, item]);
                setExpandedItem(item.id);
              }}
            />
          </section>
          <section
            className="panel"
            id="editor-details"
            hidden={section !== "details"}
          >
            <div className="editor-section-heading">
              <span className="editor-section-icon">
                <BookOpen size={22} />
              </span>
              <div>
                <p className="eyebrow">05 / HELP LEARNERS CHOOSE</p>
                <h2>Course details</h2>
                <p>Answer questions before learners enroll.</p>
              </div>
            </div>
            <details className="editor-information-preview">
              <summary id="course-information-preview">
                Preview Course Information
              </summary>
              <p className="small muted">
                This uses your current editor values. Learners see the latest
                published version.
              </p>
              <CourseInformation
                course={course}
                headingId="course-information-preview"
              />
            </details>
            <CourseDetailsSettings
              settings={course.settings}
              onChange={(s) => field("settings", s)}
            />
          </section>
          <div className="editor-toolbar">
            <span className="small muted">
              Save your draft, then submit it for review.
            </span>
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : "Save draft ↗"}
            </button>
          </div>
        </fieldset>
      </div>
    </form>
  );
}
