export type QuizQuestion = {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
};
export type QuizDraft = { type: "mcq" | "tf"; questions: QuizQuestion[] };

/** Reject malformed questions instead of displaying an unanswerable quiz. */
export function readQuiz(
  value: string | null | undefined,
  trueFalse: [string, string],
): QuizDraft {
  try {
    const parsed = JSON.parse(value || "{}");
    const type = parsed?.type === "tf" ? "tf" : "mcq";
    const questions: QuizQuestion[] = [];
    for (const q of Array.isArray(parsed?.questions) ? parsed.questions : []) {
      if (!q || typeof q.question !== "string" || !q.question.trim()) continue;
      const options = type === "tf" ? trueFalse : q.options;
      if (
        !Array.isArray(options) ||
        options.length < 2 ||
        options.length > 4 ||
        options.some((o) => typeof o !== "string" || !o.trim())
      )
        continue;
      if (
        !Number.isInteger(q.correct) ||
        q.correct < 0 ||
        q.correct >= options.length
      )
        continue;
      questions.push({
        question: q.question.trim(),
        options,
        correct: q.correct,
        explanation: typeof q.explanation === "string" ? q.explanation : "",
      });
    }
    return { type, questions };
  } catch {
    return { type: "mcq", questions: [] };
  }
}

export function hasAccess(
  user: {
    role: string;
    status: string;
    access: Record<string, boolean>;
  } | null,
  key: string,
) {
  return Boolean(
    user &&
      user.status === "active" &&
      (user.role === "admin" || user.access[key]),
  );
}
