import { hasAccess } from "@/lib/study-rules";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb } from "../../../db";
import { sessions, users } from "../../../db/schema";
import { readCookie, SESSION_COOKIE } from "./auth";
import { generatedStudentIdForIdentity } from "./student-id";

export type Access = {
  classes: boolean;
  recordings: boolean;
  homeworks: boolean;
  quizzes: boolean;
  anatomy: boolean;
};

export type Identity = {
  authUserId: string;
  email: string;
  displayName: string;
};

const defaultAccess: Access = {
  classes: false,
  recordings: false,
  homeworks: false,
  quizzes: false,
  anatomy: false,
};

export async function getIdentity(): Promise<Identity | null> {
  const requestHeaders = await headers();
  const localToken = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  if (localToken) {
    const db = getDb();
    const [session] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.token, localToken))
      .limit(1);
    if (session && session.expiresAt > Date.now()) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, session.userId))
        .limit(1);
      if (user) {
        return {
          authUserId: user.authUserId || `local:${user.id}`,
          email: user.email.toLowerCase(),
          displayName: user.displayName,
        };
      }
    }
  }
  const authUserId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  if (!authUserId || !email) return null;

  const encodedName = requestHeaders.get("oai-authenticated-user-full-name");
  const displayName =
    encodedName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? safeDecode(encodedName) || email
      : email;

  return { authUserId, email: email.toLowerCase(), displayName };
}

export async function ensureCurrentUser(identity: Identity) {
  const db = getDb();
  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.authUserId, identity.authUserId))
    .limit(1);
  if (user && !user.studentId) {
    [user] = await db
      .update(users)
      .set({ studentId: generatedStudentIdForIdentity(identity.authUserId) })
      .where(eq(users.id, user.id))
      .returning();
  }
  if (!user) {
    [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, identity.email))
      .limit(1);
    if (user) {
      [user] = await db
        .update(users)
        .set({
          authUserId: identity.authUserId,
          studentId:
            user.studentId || generatedStudentIdForIdentity(identity.authUserId),
          displayName: identity.displayName,
        })
        .where(eq(users.id, user.id))
        .returning();
    }
  }

  if (!user) {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users);
    const isFirstUser = Number(count) === 0;
    [user] = await db
      .insert(users)
      .values({
        authUserId: identity.authUserId,
        studentId: generatedStudentIdForIdentity(identity.authUserId),
        email: identity.email,
        displayName: identity.displayName,
        role: isFirstUser ? "admin" : "student",
        status: isFirstUser ? "active" : "pending",
        accessJson: JSON.stringify(
          isFirstUser
            ? {
                classes: true,
                recordings: true,
                homeworks: true,
                quizzes: true,
                anatomy: true,
              }
            : defaultAccess,
        ),
      })
      .returning();
  }
  return { db, user };
}

export function parseAccess(value: string | null | undefined): Access {
  try {
    const parsed = JSON.parse(value || "{}");
    return {
      classes: Boolean(parsed.classes),
      recordings: Boolean(parsed.recordings),
      homeworks: Boolean(parsed.homeworks),
      quizzes: Boolean(parsed.quizzes),
      anatomy: Boolean(parsed.anatomy),
    };
  } catch {
    return defaultAccess;
  }
}

export function canRead(user: typeof users.$inferSelect, kind: string) {
  const kinds: Record<string, string> = {
    class: "classes",
    video: "recordings",
    audio: "recordings",
    homework: "homeworks",
    quiz: "quizzes",
  };
  const key = kinds[kind];
  return Boolean(
    key && hasAccess({ ...user, access: parseAccess(user.accessJson) }, key),
  );
}

export function requireAdmin(user: typeof users.$inferSelect) {
  if (user.role !== "admin" || user.status !== "active") {
    throw new Response(JSON.stringify({ error: "Admin access required" }), {
      status: 403,
    });
  }
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}
