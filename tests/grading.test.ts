import { test } from "node:test";
import assert from "node:assert/strict";
import {
  grade,
  evaluate,
  courseSchema,
  type Question,
  type Item,
} from "../src/lib/curriculum";
const q: Question = {
  id: "q",
  prompt: "Choose both",
  type: "MULTIPLE",
  options: ["A", "B", "C"],
  answers: ["A", "B"],
  points: 2,
  explanation: "",
  caseSensitive: false,
};
test("multiple choice requires an exact set and rejects duplicate answer tricks", () => {
  assert.equal(grade([q], { q: ["B", "A"] }), 100);
  assert.equal(grade([q], { q: ["A"] }), 0);
  assert.equal(grade([q], { q: ["A", "B", "C"] }), 0);
  assert.equal(grade([q], { q: ["A", "A"] }), 0);
});
test("blank matching honors accepted strings, whitespace and case policy", () => {
  const blank = {
    ...q,
    type: "BLANK" as const,
    options: [],
    answers: ["CSS", "Cascading Style Sheets"],
  };
  assert.equal(grade([blank], { q: [" css "] }), 100);
  assert.equal(grade([{ ...blank, caseSensitive: true }], { q: ["css"] }), 0);
  assert.equal(grade([blank], { q: ["CSS", "wrong"] }), 0);
});
test("grading weights question points and treats unanswered questions as zero", () => {
  assert.equal(
    grade([q, { ...q, id: "q2", points: 3 }], { q: ["A", "B"] }),
    40,
  );
  assert.equal(grade([q], {}), 0);
});
const lesson: Item = {
  id: "lesson",
  title: "Lesson",
  section: "Start",
  type: "LESSON",
  content: "text",
  videoUrl: "",
  preview: false,
  required: true,
  minutes: 5,
  questions: [],
  attemptLimit: 3,
  timeLimit: 0,
  passPercent: 70,
  feedback: "NEVER",
};
const quiz: Item = { ...lesson, id: "quiz", type: "QUIZ", questions: [q] };
test("default course completion requires lessons and passing required quizzes", () => {
  const attempts = [{ itemId: "quiz", score: 100, passed: true }];
  assert.equal(
    evaluate([lesson, quiz], [], attempts, "ALL_REQUIRED", 70),
    false,
  );
  assert.equal(
    evaluate([lesson, quiz], ["lesson"], [], "ALL_REQUIRED", 70),
    false,
  );
  assert.equal(
    evaluate([lesson, quiz], ["lesson"], attempts, "ALL_REQUIRED", 70),
    true,
  );
});
test("weighted average uses the best attempt and requires every required quiz", () => {
  const quiz2 = { ...quiz, id: "quiz2", questions: [{ ...q, points: 8 }] };
  assert.equal(
    evaluate(
      [quiz, quiz2],
      [],
      [{ itemId: "quiz", score: 100, passed: true }],
      "QUIZ_AVERAGE",
      70,
    ),
    false,
  );
  assert.equal(
    evaluate(
      [quiz, quiz2],
      [],
      [
        { itemId: "quiz", score: 100, passed: true },
        { itemId: "quiz2", score: 50, passed: false },
      ],
      "QUIZ_AVERAGE",
      70,
    ),
    false,
  );
});
test("course validation rejects embedded executable URLs and duplicate item IDs", () => {
  const base = {
    title: "Test course",
    summary: "A useful test course",
    description: "",
    category: "Design",
    level: "Beginner",
    color: "sage",
    duration: "1 hour",
    outcomes: [],
    accessDays: null,
    capacity: null,
    retakeLimit: 0,
    evaluation: "ALL_REQUIRED",
    passPercent: 70,
  };
  assert.equal(
    courseSchema.safeParse({
      ...base,
      curriculum: [{ ...lesson, videoUrl: "javascript:alert(1)" }],
    }).success,
    false,
  );
  assert.equal(
    courseSchema.safeParse({ ...base, curriculum: [lesson, lesson] }).success,
    false,
  );
});

test("final-quiz completion uses the chosen required quiz and course threshold", () => {
  const other = { ...quiz, id: "other" };
  assert.equal(
    evaluate(
      [lesson, quiz, other],
      [],
      [{ itemId: "other", score: 100, passed: true }],
      "FINAL_QUIZ",
      80,
      "quiz",
    ),
    false,
  );
  assert.equal(
    evaluate(
      [lesson, quiz],
      [],
      [{ itemId: "quiz", score: 79, passed: true }],
      "FINAL_QUIZ",
      80,
      "quiz",
    ),
    false,
  );
  assert.equal(
    evaluate(
      [lesson, quiz],
      [],
      [{ itemId: "quiz", score: 80, passed: false }],
      "FINAL_QUIZ",
      80,
      "quiz",
    ),
    true,
  );
  assert.equal(
    evaluate(
      [lesson, { ...quiz, required: false }],
      [],
      [{ itemId: "quiz", score: 100, passed: true }],
      "FINAL_QUIZ",
      80,
      "quiz",
    ),
    false,
  );
});
