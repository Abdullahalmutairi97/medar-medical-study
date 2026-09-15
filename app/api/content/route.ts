import { desc, eq } from "drizzle-orm";
import { content } from "../../../db/schema";
import { canRead, ensureCurrentUser, getIdentity } from "../_lib/access";

export async function GET() {
  const identity = await getIdentity();
  if (!identity) return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    const rows = await db.select().from(content).where(eq(content.published, true)).orderBy(desc(content.createdAt), desc(content.id));
    return Response.json({ content: rows.filter((item) => canRead(user, item.kind)).map((item) => ({ ...item, fileUrl: item.fileKey ? `/api/content/${item.id}/file` : null })) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Content unavailable" }, { status: 500 });
  }
}
