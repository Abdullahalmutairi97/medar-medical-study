import { eq } from "drizzle-orm";
import { users } from "../../../../../db/schema";
import {
  ensureCurrentUser,
  getIdentity,
  requireAdmin,
} from "../../../_lib/access";
import { isValidStudentId, normalizeStudentId } from "../../../_lib/student-id";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const identity = await getIdentity();
  if (!identity)
    return Response.json({ error: "Sign in required" }, { status: 401 });
  try {
    const { db, user } = await ensureCurrentUser(identity);
    requireAdmin(user);
    const { id } = await context.params;
    const payload = (await request.json()) as {
      studentId?: string;
      displayName?: string;
      role?: string;
      status?: string;
      access?: Record<string, boolean>;
    };
    if (
      Number(id) === user.id &&
      (payload.role !== "admin" || payload.status !== "active")
    ) {
      return Response.json(
        { error: "You cannot disable your own admin access" },
        { status: 400 },
      );
    }
    const studentId = normalizeStudentId(payload.studentId);
    if (!isValidStudentId(studentId))
      return Response.json({ error: "A valid student ID is required" }, { status: 400 });
    const [saved] = await db
      .update(users)
      .set({
        studentId,
        displayName: payload.displayName?.trim(),
        role: payload.role === "admin" ? "admin" : "student",
        status: payload.status === "active" ? "active" : "pending",
        accessJson: JSON.stringify({
          classes: Boolean(payload.access?.classes),
          recordings: Boolean(payload.access?.recordings),
          homeworks: Boolean(payload.access?.homeworks),
          quizzes: Boolean(payload.access?.quizzes),
          anatomy: Boolean(payload.access?.anatomy),
        }),
      })
      .where(eq(users.id, Number(id)))
      .returning();
    if (!saved)
      return Response.json({ error: "User not found" }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Response
            ? "Admin access required"
            : "Could not update user",
      },
      { status: error instanceof Response ? 403 : 500 },
    );
  }
}
