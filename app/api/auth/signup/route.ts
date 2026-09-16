import { eq, sql } from "drizzle-orm";
import { getDb } from "../../../../db";
import { users } from "../../../../db/schema";
import {
  createSession,
  hashPassword,
  publicUser,
  sessionCookie,
} from "../../_lib/auth";
import {
  internalEmailForStudentId,
  isValidStudentId,
  normalizeStudentId,
} from "../../_lib/student-id";
const fullAccess = {
  classes: true,
  recordings: true,
  homeworks: true,
  quizzes: true,
  anatomy: true,
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      studentId?: string;
      password?: string;
      displayName?: string;
    };
    const studentId = normalizeStudentId(body.studentId);
    const password = String(body.password || "");
    const displayName = String(body.displayName || "").trim();
    if (!isValidStudentId(studentId))
      return Response.json(
        { error: "Enter a valid student ID (2-40 letters, numbers, - or _)." },
        { status: 400 },
      );
    if (password.length < 8)
      return Response.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    if (displayName.length < 2 || displayName.length > 80)
      return Response.json(
        { error: "Enter your name (at least two characters)." },
        { status: 400 },
      );

    const db = getDb();
    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.studentId, studentId))
      .limit(1);
    if (user?.passwordHash || user?.authUserId)
      return Response.json(
        { error: "This account already exists. Sign in instead." },
        { status: 409 },
      );
    const passwordData = await hashPassword(password);

    if (user) {
      [user] = await db
        .update(users)
        .set({
          passwordHash: passwordData.hash,
          passwordSalt: passwordData.salt,
          authUserId: user.authUserId || `local:${crypto.randomUUID()}`,
          studentId,
          displayName,
        })
        .where(eq(users.id, user.id))
        .returning();
    } else {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)` })
        .from(users);
      const isFirstUser = Number(count) === 0;
      [user] = await db
        .insert(users)
        .values({
          authUserId: `local:${crypto.randomUUID()}`,
          studentId,
          email: internalEmailForStudentId(studentId),
          displayName,
          passwordHash: passwordData.hash,
          passwordSalt: passwordData.salt,
          role: isFirstUser ? "admin" : "student",
          status: isFirstUser ? "active" : "pending",
          accessJson: JSON.stringify(
            isFirstUser
              ? fullAccess
              : {
                  classes: false,
                  recordings: false,
                  homeworks: false,
                  quizzes: false,
                  anatomy: false,
                },
          ),
        })
        .returning();
    }

    const token = await createSession(user.id);
    const response = Response.json({ user: publicUser(user) });
    response.headers.set("Set-Cookie", sessionCookie(token));
    return response;
  } catch (error) {
    console.error("signup failed", error);
    return Response.json(
      { error: "Could not create the account right now. Try again." },
      { status: 500 },
    );
  }
}
