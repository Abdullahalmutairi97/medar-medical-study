import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { users } from "../../../../db/schema";
import { createSession, publicUser, sessionCookie, verifyPassword } from "../../_lib/auth";
import { isValidStudentId, normalizeStudentId } from "../../_lib/student-id";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { studentId?: string; password?: string };
    const studentId = normalizeStudentId(body.studentId);
    const password = String(body.password || "");
    if (!isValidStudentId(studentId) || !password) return Response.json({ error: "Enter your student ID and password." }, { status: 400 });
    const [user] = await getDb().select().from(users).where(eq(users.studentId, studentId)).limit(1);
    if (!user?.passwordHash || !user.passwordSalt || !(await verifyPassword(password, user.passwordHash, user.passwordSalt))) {
      return Response.json({ error: "Incorrect student ID or password." }, { status: 401 });
    }
    const token = await createSession(user.id);
    const response = Response.json({ user: publicUser(user) });
    response.headers.set("Set-Cookie", sessionCookie(token));
    return response;
  } catch (error) {
    console.error("login failed", error);
    return Response.json({ error: "Could not sign in right now. Try again." }, { status: 500 });
  }
}
