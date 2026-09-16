import { asc, eq } from "drizzle-orm";
import { users } from "../../../../db/schema";
import {
  ensureCurrentUser,
  getIdentity,
  parseAccess,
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
      .from(users)
      .orderBy(asc(users.createdAt), asc(users.id));
    return Response.json({
      users: rows.map((item) => ({
        id: item.id,
        email: item.email,
        displayName: item.displayName,
        role: item.role,
        status: item.status,
        access: parseAccess(item.accessJson),
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Admin access required"
            : "Could not load users",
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
    const payload = (await request.json()) as {
      email?: string;
      displayName?: string;
      role?: string;
      status?: string;
      access?: Record<string, boolean>;
    };
    const email = payload.email?.trim().toLowerCase();
    if (!email || !email.includes("@"))
      return Response.json({ error: "Email is required" }, { status: 400 });
    const accessJson = JSON.stringify({
      classes: Boolean(payload.access?.classes),
      recordings: Boolean(payload.access?.recordings),
      homeworks: Boolean(payload.access?.homeworks),
      quizzes: Boolean(payload.access?.quizzes),
      anatomy: Boolean(payload.access?.anatomy),
    });
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (
      existing?.id === user.id &&
      (payload.role !== "admin" || payload.status !== "active")
    ) {
      return Response.json(
        { error: "You cannot disable your own admin access" },
        { status: 400 },
      );
    }
    const [saved] = existing
      ? await db
          .update(users)
          .set({
            displayName: payload.displayName?.trim() || email,
            role: payload.role === "admin" ? "admin" : "student",
            status: payload.status === "active" ? "active" : "pending",
            accessJson,
          })
          .where(eq(users.id, existing.id))
          .returning()
      : await db
          .insert(users)
          .values({
            email,
            displayName: payload.displayName?.trim() || email,
            role: payload.role === "admin" ? "admin" : "student",
            status: payload.status === "active" ? "active" : "pending",
            accessJson,
          })
          .returning();
    return Response.json(
      {
        user: {
          id: saved.id,
          email: saved.email,
          displayName: saved.displayName,
          role: saved.role,
          status: saved.status,
          access: JSON.parse(saved.accessJson),
        },
      },
      { status: existing ? 200 : 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Admin access required"
            : "Could not save user",
      },
      { status: error instanceof Response ? 403 : 500 },
    );
  }
}
