import { desc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { notes, users } from "../../../db/schema";
import { ensureCurrentUser, getIdentity } from "../_lib/access";

const allowedExtensions = new Set(["pdf", "txt", "md", "rtf", "doc", "docx"]);
const maxFileSize = 20 * 1024 * 1024;

function extensionOf(name: string) {
  const extension = name.toLowerCase().split(".").pop();
  return extension || "";
}

function isAllowedFile(file: File) {
  return (
    file.size <= maxFileSize && allowedExtensions.has(extensionOf(file.name))
  );
}

function fileUrl(id: number, fileKey: string | null) {
  return fileKey ? `/api/notes/${id}/file` : null;
}

export async function GET() {
  const identity = await getIdentity();
  if (!identity)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    if (user.status !== "active")
      return Response.json(
        { error: "Active account required" },
        { status: 403 },
      );
    const rows = await db
      .select({
        id: notes.id,
        title: notes.title,
        body: notes.body,
        fileKey: notes.fileKey,
        fileName: notes.fileName,
        fileType: notes.fileType,
        fileSize: notes.fileSize,
        createdBy: notes.createdBy,
        createdAt: notes.createdAt,
        authorName: users.displayName,
      })
      .from(notes)
      .leftJoin(users, eq(notes.createdBy, users.id))
      .orderBy(desc(notes.createdAt), desc(notes.id));
    return Response.json({
      notes: rows.map((note) => ({
        ...note,
        authorName: note.authorName || "Medical student",
        fileUrl: fileUrl(note.id, note.fileKey),
      })),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Notes unavailable" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const identity = await getIdentity();
  if (!identity)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    if (user.status !== "active")
      return Response.json(
        { error: "Active account required" },
        { status: 403 },
      );
    const form = await request.formData();
    const title = String(form.get("title") || "").trim();
    const body = String(form.get("body") || "").trim();
    const file = form.get("file");
    if (!title)
      return Response.json(
        { error: "A note title is required" },
        { status: 400 },
      );
    if (!body && !(file instanceof File && file.size > 0))
      return Response.json(
        { error: "Write a note or attach a file" },
        { status: 400 },
      );

    let fileKey: string | null = null;
    let fileName: string | null = null;
    let fileType: string | null = null;
    let fileSize: number | null = null;
    const bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
    if (file instanceof File && file.size > 0) {
      if (!isAllowedFile(file))
        return Response.json(
          { error: "Only PDF and text documents up to 20 MB are supported" },
          { status: 400 },
        );
      if (!bucket)
        return Response.json(
          { error: "File storage is unavailable" },
          { status: 503 },
        );
      fileKey = `notes/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
      fileName = file.name;
      fileType = file.type || "application/octet-stream";
      fileSize = file.size;
      await bucket.put(fileKey, file.stream(), {
        httpMetadata: { contentType: fileType },
      });
    }

    const [saved] = await db
      .insert(notes)
      .values({
        title,
        body,
        fileKey,
        fileName,
        fileType,
        fileSize,
        createdBy: user.id,
      })
      .returning();
    return Response.json(
      {
        note: {
          ...saved,
          authorName: user.displayName,
          fileUrl: fileUrl(saved.id, saved.fileKey),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Active account required"
            : error instanceof Error
              ? error.message
              : "Could not save note",
      },
      { status: error instanceof Response ? 403 : 500 },
    );
  }
}
