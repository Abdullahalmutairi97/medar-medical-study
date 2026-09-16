import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { notes } from "../../../../../db/schema";
import { ensureCurrentUser, getIdentity } from "../../../_lib/access";

export async function GET(
  _: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await getIdentity();
  if (!identity) return new Response("Sign in required", { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    if (user.status !== "active")
      return Response.json(
        { error: "Active account required" },
        { status: 403 },
      );
    const { id } = await context.params;
    const [note] = await db
      .select()
      .from(notes)
      .where(eq(notes.id, Number(id)))
      .limit(1);
    if (!note?.fileKey) return new Response("Not found", { status: 404 });
    const bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
    if (!bucket) return new Response("Storage unavailable", { status: 503 });
    const object = await bucket.get(note.fileKey);
    if (!object) return new Response("Not found", { status: 404 });
    const fileName = (note.fileName || note.title).replace(
      /[^a-z0-9._-]/gi,
      "_",
    );
    const disposition =
      note.fileType === "application/pdf" ? "inline" : "attachment";
    return new Response(object.body, {
      headers: {
        "Content-Type":
          object.httpMetadata?.contentType ||
          note.fileType ||
          "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${fileName}"`,
      },
    });
  } catch {
    return new Response("Could not load file", { status: 500 });
  }
}
