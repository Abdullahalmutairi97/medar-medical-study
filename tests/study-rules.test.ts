import test from "node:test";
import assert from "node:assert/strict";
import { readQuiz, hasAccess } from "../lib/study-rules.ts";

test("pending users including admins cannot access content", () => {
  for (const role of ["admin", "student"])
    assert.equal(
      hasAccess(
        { role, status: "pending", access: { classes: true } },
        "classes",
      ),
      false,
    );
  assert.equal(
    hasAccess(
      { role: "student", status: "active", access: { classes: false } },
      "classes",
    ),
    false,
  );
  assert.equal(
    hasAccess(
      { role: "student", status: "active", access: { classes: true } },
      "classes",
    ),
    true,
  );
  assert.equal(
    hasAccess({ role: "admin", status: "active", access: {} }, "classes"),
    true,
  );
});
test("malformed quiz data cannot produce blank or unanswerable questions", () => {
  for (const data of ["bad", "null", '{"questions":[null,{}]}'])
    assert.deepEqual(readQuiz(data, ["True", "False"]).questions, []);
  const q = { question: "A question", options: ["A", "B"], correct: 1 };
  const questions = [
    q,
    { ...q, correct: 2 },
    { ...q, correct: 0.5 },
    { ...q, options: ["A", null] },
    { ...q, options: ["A"] },
    { ...q, question: " " },
  ];
  assert.equal(
    readQuiz(JSON.stringify({ questions }), ["True", "False"]).questions.length,
    1,
  );
});
test("true-false labels localize without changing the correct answer", () => {
  const quiz = readQuiz(
    JSON.stringify({
      type: "tf",
      questions: [{ question: "Statement", correct: 1 }],
    }),
    ["صح", "خطأ"],
  );
  assert.deepEqual(quiz.questions[0].options, ["صح", "خطأ"]);
  assert.equal(quiz.questions[0].correct, 1);
});
