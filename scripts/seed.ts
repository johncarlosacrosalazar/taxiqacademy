import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { courseSchema, type Item } from "../src/lib/curriculum";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
if (process.env.NODE_ENV === "production")
  throw new Error("Development seeding is disabled in production.");
const target = new URL(process.env.DATABASE_URL!);
if (!["localhost", "127.0.0.1"].includes(target.hostname))
  throw new Error("Demo seeding is limited to a local database.");
mkdirSync(".local", { recursive: true });
const password = existsSync(".local/demo-accounts.json")
  ? JSON.parse(readFileSync(".local/demo-accounts.json", "utf8")).password
  : randomBytes(15).toString("base64url");
const accounts = [
  {
    id: "demo-admin",
    name: "Academy Admin",
    email: "admin@theacademy.local",
    roles: ["STUDENT", "INSTRUCTOR", "ADMIN"],
  },
  {
    id: "demo-instructor",
    name: "Jamie Rivera",
    email: "instructor@theacademy.local",
    roles: ["STUDENT", "INSTRUCTOR"],
  },
  {
    id: "demo-student",
    name: "Alex Morgan",
    email: "student@theacademy.local",
    roles: ["STUDENT"],
  },
];
const hashed = await hashPassword(password);
for (const user of accounts) {
  await db.user.upsert({
    where: { id: user.id },
    create: { ...user, emailVerified: true },
    update: {},
  });
  await db.account.upsert({
    where: {
      providerId_accountId: { providerId: "credential", accountId: user.id },
    },
    create: {
      id: `account-${user.id}`,
      providerId: "credential",
      accountId: user.id,
      userId: user.id,
      password: hashed,
    },
    update: {},
  });
}
writeFileSync(
  ".local/demo-accounts.json",
  JSON.stringify(
    {
      password,
      accounts: accounts.map((a) => ({
        name: a.name,
        email: a.email,
        roles: a.roles,
      })),
    },
    null,
    2,
  ),
  { mode: 0o600 },
);
const specs = [
  {
    slug: "web-development-foundations",
    title: "Web development, from the ground up",
    summary:
      "Understand the web and build your first page with HTML, CSS, and a little curiosity.",
    category: "Development",
    color: "sage",
    duration: "2 hours",
    outcomes: [
      "Understand how a browser loads a page",
      "Write meaningful HTML",
      "Style a responsive layout",
      "Plan your first small web project",
    ],
    lessons: [
      [
        "How the web fits together",
        "The web is a conversation between a browser and a server. When you open a URL, your browser requests a resource and the server responds. HTML describes the page, CSS controls its presentation, and JavaScript adds behavior.\n\nA useful first project is a personal introduction page. Start with a heading, a paragraph about yourself, and a link to something you enjoy. You can open an HTML file in your browser without a server.\n\nTry it: sketch the content of your introduction page on paper. Identify the most important heading and the order you want people to read it.",
      ],
      [
        "Give your content a structure",
        "HTML elements give content meaning. Use h1 for the main page heading, p for paragraphs, a for links, and button for actions. A link takes a reader somewhere; a button performs an action.\n\nChoose elements for their meaning before thinking about appearance. A logical heading order and descriptive link text help people navigate with assistive technology.\n\nTry it: write an introduction with a heading, two paragraphs, and a list of three interests. Give every link a descriptive label.",
      ],
      [
        "Make it feel like you",
        "CSS sets layout, spacing, typography, and color. Start with a limited palette and consistent spacing. A layout should adapt to the available screen width rather than assume every visitor has a large monitor.\n\nUse flexible widths and test long content. Make sure text remains readable and buttons remain easy to reach on a narrow screen.\n\nTry it: choose one background color and one text color. Test their contrast, then inspect your page at a phone-sized width.",
      ],
    ],
    questions: [
      {
        prompt: "What gives web content its structure?",
        type: "SINGLE",
        options: ["HTML", "CSS", "A domain name"],
        answers: ["HTML"],
        explanation:
          "HTML describes the structure and meaning of page content.",
      },
      {
        prompt: "Which choices support accessible navigation?",
        type: "MULTIPLE",
        options: [
          "Descriptive link text",
          "Logical headings",
          "Using only color to indicate status",
        ],
        answers: ["Descriptive link text", "Logical headings"],
        explanation:
          "Clear link labels and heading order help readers understand and navigate a page.",
      },
      {
        prompt: "A responsive layout adapts to the available screen width.",
        type: "TRUE_FALSE",
        options: ["True", "False"],
        answers: ["True"],
        explanation:
          "Responsive layouts work across a range of viewport sizes.",
      },
      {
        prompt: "Which language controls the presentation of a web page?",
        type: "BLANK",
        options: [],
        answers: ["CSS", "Cascading Style Sheets"],
        explanation: "CSS stands for Cascading Style Sheets.",
      },
    ],
  },
  {
    slug: "design-for-everyday-ideas",
    title: "A practical introduction to good design",
    summary:
      "Bring clarity to your ideas with thoughtful layouts, typography, and visual hierarchy.",
    category: "Design",
    color: "peach",
    duration: "90 minutes",
    outcomes: [
      "Create a clear visual hierarchy",
      "Choose readable type",
      "Use space with intention",
      "Review a layout with fresh eyes",
    ],
    lessons: [
      [
        "Design starts with a purpose",
        "Before choosing a color or typeface, decide what your reader needs to understand or do. A clear purpose helps you decide what belongs on the page.\n\nTry it: choose a poster, invitation, or page you want to make. Write one sentence describing its purpose and the audience it serves.",
      ],
      [
        "Make the important things easy to see",
        "Visual hierarchy directs attention. Size, contrast, spacing, and position help a reader find the main message and move through supporting information.\n\nUse a small number of type sizes. Group related details and give separate ideas room to breathe. Empty space is part of the composition.\n\nTry it: arrange a title, a short description, and an action in three different layouts. Which one makes the reading order clearest?",
      ],
      [
        "Review, simplify, repeat",
        "Review a design at its actual size. Check readability, contrast, alignment, and the order of information. Remove elements that do not help the reader.\n\nTry it: ask someone to look at your layout for five seconds. Ask what they noticed first and what they would do next. Use their answer to guide one revision.",
      ],
    ],
    questions: [
      {
        prompt: "What should guide your design decisions first?",
        type: "SINGLE",
        options: [
          "The reader’s purpose",
          "The newest font",
          "The number of colors",
        ],
        answers: ["The reader’s purpose"],
        explanation: "Start with the audience and the task the design serves.",
      },
      {
        prompt: "Empty space can help group information.",
        type: "TRUE_FALSE",
        options: ["True", "False"],
        answers: ["True"],
        explanation: "Spacing shows relationships and separates ideas.",
      },
    ],
  },
  {
    slug: "turn-an-idea-into-a-plan",
    title: "Turn your next idea into a clear plan",
    summary:
      "Move from a spark of inspiration to a focused project with useful, achievable next steps.",
    category: "Business",
    color: "lavender",
    duration: "75 minutes",
    outcomes: [
      "Define a useful outcome",
      "Break a goal into small steps",
      "Prioritize your next action",
      "Review progress without losing focus",
    ],
    lessons: [
      [
        "Find the outcome behind the idea",
        "An idea becomes easier to act on when you can describe the change it will make. Instead of starting with a long task list, write a specific outcome.\n\nTry it: complete this sentence: ‘When this project is finished, someone will be able to…’ Make the result observable.",
      ],
      [
        "Choose a small first milestone",
        "A milestone is a useful point at which you can review progress. Choose a small result that can teach you something. Identify the tasks needed to reach it, who owns them, and what each task depends on.\n\nTry it: list three tasks for your first milestone. Make the first task small enough to start today.",
      ],
      [
        "Make time to learn and adjust",
        "A plan is a tool for making decisions as you learn. Set a regular review time. Compare the result with your intended outcome, identify what has changed, and choose the next useful action.\n\nTry it: schedule a short review and write down one question you want that review to answer.",
      ],
    ],
    questions: [
      {
        prompt: "A useful project outcome describes an observable result.",
        type: "TRUE_FALSE",
        options: ["True", "False"],
        answers: ["True"],
        explanation:
          "An observable result makes it easier to evaluate progress.",
      },
      {
        prompt: "What is a useful next step after reviewing progress?",
        type: "SINGLE",
        options: [
          "Choose the next useful action",
          "Ignore what changed",
          "Add every possible feature",
        ],
        answers: ["Choose the next useful action"],
        explanation: "Use the review to make a focused next decision.",
      },
    ],
  },
] as const;
for (const spec of specs) {
  if (await db.course.findUnique({ where: { slug: spec.slug } })) continue;
  const curriculum: Item[] = spec.lessons.map(([title, content], i) => ({
    id: `lesson-${i + 1}`,
    title,
    content,
    type: "LESSON",
    section: i === 0 ? "01 · Foundations" : "02 · Put it into practice",
    videoUrl: "",
    preview: i === 0,
    required: true,
    minutes: 15,
    questions: [],
    attemptLimit: 3,
    timeLimit: 0,
    passPercent: 70,
    feedback: "AFTER_LAST",
  }));
  curriculum.push({
    id: "quiz-1",
    title: "Bring it all together",
    section: "03 · Check your understanding",
    type: "QUIZ",
    content: "A few questions to help you reflect on what you’ve learned.",
    videoUrl: "",
    preview: false,
    required: true,
    minutes: 10,
    attemptLimit: 3,
    timeLimit: 0,
    passPercent: 70,
    feedback: "AFTER_ATTEMPT",
    questions: spec.questions.map((q, i) => ({
      ...q,
      options: [...q.options],
      answers: [...q.answers],
      id: `question-${i + 1}`,
      points: 1,
      caseSensitive: false,
    })),
  });
  const input = courseSchema.parse({
    title: spec.title,
    summary: spec.summary,
    description:
      spec.summary +
      "\n\nThis short, self-paced course combines clear explanations with small exercises you can try right away. Work through each lesson and finish with a knowledge check.",
    category: spec.category,
    color: spec.color,
    level: "Beginner",
    duration: spec.duration,
    requirements: "No prior experience required.",
    audience: "Curious people who want a practical place to start.",
    outcomes: [...spec.outcomes],
    curriculum,
    accessDays: null,
    capacity: null,
    retakeLimit: 2,
    evaluation: "ALL_REQUIRED",
    passPercent: 70,
  });
  await db.$transaction(async (tx) => {
    const course = await tx.course.create({
      data: {
        slug: spec.slug,
        ownerId: "demo-instructor",
        status: "PUBLISHED",
      },
    });
    const revision = await tx.courseRevision.create({
      data: { ...input, courseId: course.id, version: 1, state: "PUBLISHED" },
    });
    await tx.course.update({
      where: { id: course.id },
      data: { publishedRevisionId: revision.id },
    });
  });
}
console.log(
  "Created local demo accounts and three starter courses. Sign-in details: .local/demo-accounts.json",
);
await db.$disconnect();
