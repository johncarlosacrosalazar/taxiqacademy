import { SaxesParser } from "saxes";
import { compile } from "html-to-text";
import { courseThumbnailSchema } from "@/lib/course-settings";
import { courseSchema, type CourseInput } from "@/lib/curriculum";

type Element = {
  name: string;
  attributes: Record<string, string>;
  children: Element[];
  text: string;
};

export class LearnPressImportError extends Error {}

const children = (node: Element, name: string) =>
  node.children.filter((child) => child.name === name);
const value = (node: Element, name: string) =>
  children(node, name)[0]?.text.trim() ?? "";
const ordered = (nodes: Element[], field: string) =>
  nodes.sort((a, b) => Number(value(a, field)) - Number(value(b, field)));
const meta = (node: Element) =>
  new Map(
    children(node, "wp:postmeta").map((entry) => [
      value(entry, "wp:meta_key"),
      value(entry, "wp:meta_value"),
    ]),
  );
const yes = (input?: string) => input === "yes" || input === "1";
const text = compile({
  wordwrap: false,
  selectors: [
    { selector: "img", format: "skip" },
    { selector: "iframe", format: "skip" },
    { selector: "a", options: { hideLinkHrefIfSameAsText: true } },
  ],
});
const plain = (input: string) => text(input).trim();

function readXml(xml: string) {
  const root: Element = { name: "", attributes: {}, children: [], text: "" };
  const stack = [root];
  const parser = new SaxesParser({ xmlns: true });
  parser.on("doctype", () => {
    throw new LearnPressImportError("XML document types are not supported.");
  });
  parser.on("opentag", (tag) => {
    if (stack.length > 40)
      throw new LearnPressImportError("XML nesting is too deep.");
    const prefix = tag.uri.includes("wordpress.org/export/")
      ? "wp:"
      : tag.uri === "http://purl.org/rss/1.0/modules/content/"
        ? "content:"
        : tag.uri.includes("/excerpt/")
          ? "excerpt:"
          : tag.uri
            ? "unknown:"
            : "";
    const node: Element = {
      name: prefix + tag.local,
      attributes: Object.fromEntries(
        Object.values(tag.attributes).map(({ name, value }) => [name, value]),
      ),
      children: [],
      text: "",
    };
    stack.at(-1)!.children.push(node);
    stack.push(node);
  });
  parser.on("closetag", () => stack.pop());
  parser.on("text", (chunk) => {
    stack.at(-1)!.text += chunk;
  });
  parser.on("cdata", (chunk) => {
    stack.at(-1)!.text += chunk;
  });
  try {
    parser.write(xml).close();
  } catch (error) {
    if (error instanceof LearnPressImportError) throw error;
    throw new LearnPressImportError("The file is not valid XML.");
  }
  const rss = children(root, "rss")[0];
  const channel = rss && children(rss, "channel")[0];
  if (!channel)
    throw new LearnPressImportError("Choose a LearnPress course XML export.");
  return channel;
}

function number(
  input: string | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  const result = Number.parseInt(input ?? "", 10);
  return Number.isFinite(result)
    ? Math.min(max, Math.max(min, result))
    : fallback;
}

function minutes(input?: string) {
  const match = input?.match(/^(\d+)\s*(second|minute|hour|day|week)s?$/i);
  if (!match) return 0;
  const factors: Record<string, number> = {
    second: 1 / 60,
    minute: 1,
    hour: 60,
    day: 1440,
    week: 10080,
  };
  return Math.ceil(Number(match[1]) * factors[match[2].toLowerCase()]);
}

function requirePost(posts: Map<string, Element>, id: string, type: string) {
  const post = posts.get(id);
  if (!post || value(post, "wp:post_type") !== type)
    throw new LearnPressImportError(
      `Missing ${type.replace("lp_", "")} ${id} in the export.`,
    );
  return post;
}

function question(post: Element, id: string) {
  const info = meta(post);
  const sourceType = info.get("_lp_type");
  const type =
    sourceType === "single_choice"
      ? "SINGLE"
      : sourceType === "multi_choice"
        ? "MULTIPLE"
        : sourceType === "true_or_false"
          ? "TRUE_FALSE"
          : undefined;
  if (!type)
    throw new LearnPressImportError(
      `Question ${id} uses an unsupported question type (${sourceType || "unspecified"}).`,
    );
  const options = ordered(children(post, "wp:answer"), "wp:answer_order").map(
    (answer) => ({
      title: plain(value(answer, "wp:answer_title")),
      correct: yes(value(answer, "wp:answer_is_true")),
    }),
  );
  return {
    id: `lp-${id}`,
    type,
    prompt: plain(value(post, "title")),
    options: options.map((option) => option.title),
    answers: options
      .filter((option) => option.correct)
      .map((option) => option.title),
    points: number(info.get("_lp_mark"), 1, 1, 100),
    explanation: plain(info.get("_lp_explanation") ?? "").slice(0, 2000),
  };
}

function convert(
  post: Element,
  posts: Map<string, Element>,
): { course: CourseInput; warnings: string[] } {
  const info = meta(post);
  const warnings = new Set<string>();
  const attachment = posts.get(info.get("_thumbnail_id") ?? "");
  const thumbnail =
    attachment && value(attachment, "wp:post_type") === "attachment"
      ? courseThumbnailSchema.safeParse(value(attachment, "wp:attachment_url"))
      : undefined;
  const assessment = info.get("_lp_course_result");
  const finalQuizId = `lp-${info.get("_lp_final_quiz") ?? ""}`;
  const curriculum = ordered(
    children(post, "wp:section"),
    "wp:section_order",
  ).flatMap((section) =>
    ordered(children(section, "wp:section_item"), "wp:item_order").map(
      (reference) => {
        const id = value(reference, "wp:item_id");
        const type = value(reference, "wp:item_type");
        if (type !== "lp_lesson" && type !== "lp_quiz")
          throw new LearnPressImportError(
            `Activity ${id} uses an unsupported type (${type || "unspecified"}).`,
          );
        const activity = requirePost(posts, id, type);
        const settings = meta(activity);
        const isQuiz = type === "lp_quiz";
        const duration = minutes(settings.get("_lp_duration"));
        const retakes = Number.parseInt(
          settings.get("_lp_retake_count") ?? "0",
          10,
        );
        if (isQuiz && (retakes < 0 || retakes >= 20))
          warnings.add(
            "Unlimited or high quiz retake limits were capped at 20 attempts.",
          );
        if (
          isQuiz &&
          (yes(settings.get("_lp_negative_marking")) ||
            yes(settings.get("_lp_instant_check")))
        )
          warnings.add(
            "Review quiz settings for negative marking or instant answer checking.",
          );
        const raw = value(activity, "content:encoded");
        const video = settings.get("_lp_lesson_video_intro") ?? "";
        const videoUrl =
          /^https:\/\/(www\.)?(youtube\.com\/embed\/|player\.vimeo\.com\/video\/)[a-zA-Z0-9_-]+$/.test(
            video,
          )
            ? video
            : "";
        if (
          (video && !videoUrl) ||
          /<(?:iframe|video|img)\b|\[(?:video|embed|audio|playlist)\b/i.test(
            raw,
          )
        )
          warnings.add(
            "Some embedded media needs to be added manually in the course editor.",
          );
        return {
          id: `lp-${id}`,
          section: plain(value(section, "wp:section_name")) || "Course content",
          title: plain(value(activity, "title")),
          type: isQuiz ? "QUIZ" : "LESSON",
          content: plain(raw),
          videoUrl,
          preview: !isQuiz && yes(settings.get("_lp_preview")),
          minutes: Math.min(600, duration || 10),
          timeLimit: isQuiz ? Math.min(300, duration) : 0,
          attemptLimit:
            retakes < 0 ? 20 : Math.max(1, Math.min(20, (retakes || 0) + 1)),
          passPercent: number(settings.get("_lp_passing_grade"), 70, 1, 100),
          feedback:
            yes(settings.get("_lp_review")) &&
            yes(settings.get("_lp_show_correct_review"))
              ? "AFTER_ATTEMPT"
              : "NEVER",
          questions: isQuiz
            ? ordered(
                children(activity, "wp:question"),
                "wp:question_order",
              ).map((entry) => {
                const questionId = value(entry, "wp:question_id");
                return question(
                  requirePost(posts, questionId, "lp_question"),
                  questionId,
                );
              })
            : [],
        };
      },
    ),
  );
  const paid =
    ["_lp_price", "_lp_regular_price", "_lp_sale_price"].some(
      (key) => Number(info.get(key)) > 0,
    ) || Boolean(info.get("_lp_external_link_buy_course"));
  const sourcePrice =
    info.get("_lp_price") ||
    info.get("_lp_regular_price") ||
    info.get("_lp_sale_price") ||
    "";
  const priceCents = /^\d+(\.\d{1,2})?$/.test(sourcePrice)
    ? Math.round(Number(sourcePrice) * 100)
    : 0;
  if (paid)
    warnings.add(
      "The source course is paid or uses external checkout. Enrollment is closed in the imported draft.",
    );
  if (priceCents >= 50 && priceCents <= 99999999)
    warnings.add(
      "The source price was copied as USD. Verify the amount and currency before opening enrollment.",
    );
  if (yes(info.get("_lp_content_drip_enable")))
    warnings.add("Review the course’s original content release schedule.");
  if (
    assessment &&
    !["evaluate_final_quiz", "evaluate_lesson", "evaluate_quiz"].includes(
      assessment,
    )
  )
    warnings.add(
      "Review course completion rules. The source assessment mode has no direct mapping.",
    );
  const categories = children(post, "category").filter(
    (entry) => entry.attributes.domain === "course_category",
  );
  const primaryCategory =
    categories.find(
      (entry) =>
        entry.attributes.parent === "0" && !/^\d/.test(entry.text.trim()),
    ) ?? categories[0];
  const description = plain(value(post, "content:encoded"));
  if (description.length > 10000)
    warnings.add("The course description was shortened to 10,000 characters.");
  const duration = info.get("_lp_duration") ?? "";
  const accessDuration = yes(info.get("_lp_block_expire_duration"))
    ? minutes(duration)
    : 0;
  const level = info.get("_lp_level");
  const result = courseSchema.safeParse({
    title: plain(value(post, "title")),
    description: description.slice(0, 10000),
    summary: (
      plain(value(post, "excerpt:encoded")) ||
      description ||
      "Course imported from LearnPress."
    )
      .replace(/\s+/g, " ")
      .slice(0, 300),
    category: primaryCategory?.text.trim().slice(0, 60) || "General",
    level:
      level === "advanced"
        ? "Advanced"
        : level === "intermediate"
          ? "Intermediate"
          : "Beginner",
    color: "blue",
    duration: duration
      .replace(
        /^(\d+) (\w+)$/,
        (_, amount, unit) => `${amount} ${unit}${amount === "1" ? "" : "s"}`,
      )
      .slice(0, 60),
    outcomes: [],
    curriculum,
    accessDays: accessDuration
      ? Math.min(3650, Math.ceil(accessDuration / 1440))
      : null,
    capacity: number(info.get("_lp_max_students"), 0, 0, 100000) || null,
    retakeLimit: number(info.get("_lp_retake_count"), 0, 0, 10),
    evaluation:
      assessment === "evaluate_final_quiz"
        ? "FINAL_QUIZ"
        : assessment === "evaluate_lesson"
          ? "LESSONS_ONLY"
          : assessment === "evaluate_quiz"
            ? "QUIZ_AVERAGE"
            : "ALL_REQUIRED",
    passPercent: number(info.get("_lp_passing_condition"), 70, 1, 100),
    settings: {
      ...(thumbnail?.success && thumbnail.data
        ? { thumbnail: thumbnail.data }
        : {}),
      priceCents: priceCents >= 50 && priceCents <= 99999999 ? priceCents : 0,
      finalQuizId: assessment === "evaluate_final_quiz" ? finalQuizId : "",
      language: info.get("thim_course_language")?.slice(0, 60) || "English",
      featured: yes(info.get("_lp_featured")),
      enrollmentOpen: !paid,
      tags: [
        ...new Set(
          categories
            .filter((entry) => entry !== primaryCategory)
            .map((entry) => entry.text.trim().slice(0, 40))
            .filter(Boolean),
        ),
      ].slice(0, 12),
    },
  });
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new LearnPressImportError(
      `${issue.path.length ? issue.path.join(".") + ": " : ""}${issue.message}`,
    );
  }
  return { course: result.data, warnings: [...warnings] };
}

export function parseLearnPressExport(xml: string) {
  const channel = readXml(xml);
  const items = children(channel, "item");
  const posts = new Map<string, Element>();
  for (const item of items) {
    const id = value(item, "wp:post_id");
    if (!id) continue;
    if (posts.has(id))
      throw new LearnPressImportError(`Duplicate post ID ${id} in the export.`);
    posts.set(id, item);
  }
  const courses = items.filter(
    (item) => value(item, "wp:post_type") === "lp_course",
  );
  if (!courses.length)
    throw new LearnPressImportError(
      "The export contains no LearnPress courses.",
    );
  const site =
    value(channel, "wp:base_blog_url") ||
    value(channel, "wp:base_site_url") ||
    value(channel, "link");
  return courses.map((post) => {
    const title = plain(value(post, "title")) || "Untitled course";
    try {
      const id = value(post, "wp:post_id");
      const source = site || value(post, "link") || value(post, "guid");
      if (!id || !source)
        throw new LearnPressImportError(
          "Missing the source site or course ID.",
        );
      return {
        title,
        sourceKey: JSON.stringify([source.replace(/\/+$/, ""), id]),
        ...convert(post, posts),
      };
    } catch (error) {
      if (!(error instanceof LearnPressImportError)) throw error;
      return { title, error: error.message };
    }
  });
}
