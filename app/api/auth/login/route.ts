import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { users } from "../../../../db/schema";
import { createSession, publicUser, sessionCookie, verifyPassword } from "../../_lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: string; password?: string };
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) return Response.json({ error: "أدخل البريد الإلكتروني وكلمة المرور." }, { status: 400 });
    const [user] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
    if (!user?.passwordHash || !user.passwordSalt || !(await verifyPassword(password, user.passwordHash, user.passwordSalt))) {
      return Response.json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." }, { status: 401 });
    }
    const token = await createSession(user.id);
    const response = Response.json({ user: publicUser(user) });
    response.headers.set("Set-Cookie", sessionCookie(token));
    return response;
  } catch (error) {
    console.error("login failed", error);
    return Response.json({ error: "تعذر تسجيل الدخول الآن. حاول مرة أخرى." }, { status: 500 });
  }
}

