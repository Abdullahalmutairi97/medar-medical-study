import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { users } from "../../../../db/schema";
import { createSession, publicUser, sessionCookie } from "../../_lib/auth";

// Demo mode is only switched on for the public demo deployment (DEMO_MODE = "1" in its Worker vars).
// It signs visitors in as one shared student account with every section unlocked, so recruiters can
// try the platform without an account. The real deployment never sets DEMO_MODE.
const DEMO_STUDENT_ID = "DEMO";
const FULL_ACCESS = JSON.stringify({ classes: true, recordings: true, homeworks: true, quizzes: true, anatomy: true });

function demoEnabled() {
  return (env as unknown as { DEMO_MODE?: string }).DEMO_MODE === "1";
}

export async function GET() {
  return Response.json({ enabled: demoEnabled() });
}

export async function POST() {
  if (!demoEnabled()) return Response.json({ error: "Not found" }, { status: 404 });
  try {
    const db = getDb();
    let [user] = await db.select().from(users).where(eq(users.studentId, DEMO_STUDENT_ID)).limit(1);
    if (!user) {
      [user] = await db
        .insert(users)
        .values({
          studentId: DEMO_STUDENT_ID,
          email: "demo@medar.local",
          displayName: "Demo Student",
          role: "student",
          status: "active",
          accessJson: FULL_ACCESS,
        })
        .returning();
    }
    const token = await createSession(user.id);
    const response = Response.json({ user: publicUser(user) });
    response.headers.set("Set-Cookie", sessionCookie(token, 60 * 60 * 24));
    return response;
  } catch (error) {
    console.error("demo sign-in failed", error);
    return Response.json({ error: "Could not open the demo right now. Try again." }, { status: 500 });
  }
}
