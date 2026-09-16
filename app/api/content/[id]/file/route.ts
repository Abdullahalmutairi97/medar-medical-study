import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { content } from "../../../../../db/schema";
import { canRead, ensureCurrentUser, getIdentity } from "../../../_lib/access";

export async function GET(
  _: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await getIdentity();
  if (!identity) return new Response("Sign in required", { status: 401 });
  const { db, user } = await ensureCurrentUser(identity);
  const { id } = await context.params;
  const [item] = await db
    .select()
    .from(content)
    .where(eq(content.id, Number(id)))
    .limit(1);
  if (!item || !item.fileKey || !item.published || !canRead(user, item.kind))
    return new Response("Not found", { status: 404 });
  const bucket = (env as unknown as { BUCKET?: R2Bucket }).BUCKET;
  if (!bucket) return new Response("Storage unavailable", { status: 503 });
  const object = await bucket.get(item.fileKey);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type":
        object.httpMetadata?.contentType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${item.title.replace(/[^a-z0-9._-]/gi, "_")}"`,
    },
  });
}
