import { readQuiz } from "@/lib/study-rules";
import { desc } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { content } from "../../../../db/schema";
import {
  ensureCurrentUser,
  getIdentity,
  requireAdmin,
} from "../../_lib/access";

export async function GET() {
  const identity = await getIdentity();
  if (!identity)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    requireAdmin(user);
    const rows = await db
      .select()
      .from(content)
      .orderBy(desc(content.createdAt), desc(content.id));
    return Response.json({
      content: rows.map((item) => ({
        ...item,
        fileUrl: item.fileKey ? `/api/content/${item.id}/file` : null,
      })),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Admin access required"
            : "Could not load content",
      },
      { status: error instanceof Response ? 403 : 500 },
    );
  }
}

export async function POST(request: Request) {
  const identity = await getIdentity();
  if (!identity)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    requireAdmin(user);
    const form = await request.formData();
    const kind = String(form.get("kind") || "class");
    const title = String(form.get("title") || "").trim();
    const description = String(form.get("description") || "").trim();
    const externalUrl = String(form.get("externalUrl") || "").trim() || null;
    const dueAt = String(form.get("dueAt") || "").trim() || null;
    const quizJson =
      kind === "quiz"
        ? String(form.get("quizJson") || "").trim() || null
        : null;
    const file = form.get("file");
    if (
      !title ||
      !["class", "video", "audio", "homework", "quiz"].includes(kind)
    )
      return Response.json(
        { error: "Title and content type are required" },
        { status: 400 },
      );
    if (externalUrl) {
      try {
        if (!["https:", "http:"].includes(new URL(externalUrl).protocol))
          throw new Error();
      } catch {
        return Response.json(
          { error: "Use an http or https link" },
          { status: 400 },
        );
      }
    }
    if (kind === "quiz") {
      const quiz = readQuiz(quizJson, ["True", "False"]);
      let count = 0;
      try {
        count = JSON.parse(quizJson || "{}").questions?.length || 0;
      } catch {
        /* Invalid quiz. */
      }
      if (!count || quiz.questions.length !== count)
        return Response.json(
          {
            error:
              "Every quiz question needs valid options and a correct answer",
          },
          { status: 400 },
        );
    }
    let fileKey: string | null = null;
    const bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
    if (file instanceof File && file.size > 0) {
      if (!bucket)
        return Response.json(
          { error: "File storage is unavailable" },
          { status: 503 },
        );
      fileKey = `content/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
      await bucket.put(fileKey, file.stream(), {
        httpMetadata: { contentType: file.type || "application/octet-stream" },
      });
    }
    const [saved] = await db
      .insert(content)
      .values({
        kind,
        title,
        description,
        externalUrl,
        fileKey,
        quizJson,
        dueAt,
        createdBy: user.id,
        published: true,
      })
      .returning();
    return Response.json({ content: saved }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Admin access required"
            : error instanceof Error
              ? error.message
              : "Could not save content",
      },
      { status: error instanceof Response ? 403 : 500 },
    );
  }
}
