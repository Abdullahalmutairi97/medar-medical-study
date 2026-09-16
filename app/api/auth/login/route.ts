import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { users } from "../../../../db/schema";
import { createSession, publicUser, sessionCookie, verifyPassword } from "../../_lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: string; password?: string };
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) return Response.json({ error: "Enter your email and password." }, { status: 400 });
    const [user] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
    if (!user?.passwordHash || !user.passwordSalt || !(await verifyPassword(password, user.passwordHash, user.passwordSalt))) {
      return Response.json({ error: "Incorrect email or password." }, { status: 401 });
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

