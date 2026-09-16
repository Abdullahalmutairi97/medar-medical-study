import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { sessions } from "../../../db/schema";
import { generatedStudentIdForUser } from "./student-id";

export const SESSION_COOKIE = "medar_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string) {
  if (!/^[a-f0-9]+$/i.test(value) || value.length % 2 !== 0) return null;
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

export function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  const match = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  if (!match) return null;
  try { return decodeURIComponent(match.slice(prefix.length)); } catch { return null; }
}

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ? hexToBytes(saltHex) : null;
  const saltBytes = salt || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  // Cloudflare Workers limits PBKDF2 to 100,000 iterations.
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: saltBytes, iterations: 100000, hash: "SHA-256" }, key, 256);
  return { hash: bytesToHex(new Uint8Array(bits)), salt: bytesToHex(saltBytes) };
}

export async function verifyPassword(password: string, passwordHash: string, passwordSalt: string) {
  const derived = await hashPassword(password, passwordSalt);
  return derived.hash === passwordHash;
}

export async function createSession(userId: number) {
  const db = getDb();
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.insert(sessions).values({ token, userId, expiresAt: Date.now() + SESSION_MAX_AGE * 1000 });
  return token;
}

export async function deleteSession(token: string | null) {
  if (!token) return;
  await getDb().delete(sessions).where(eq(sessions.token, token));
}

export function sessionCookie(token: string, maxAge = SESSION_MAX_AGE) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function publicUser(user: {
  id: number;
  studentId: string | null;
  displayName: string;
  role: string;
  status: string;
  accessJson: string;
}) {
  let access = { classes: false, recordings: false, homeworks: false, quizzes: false, anatomy: false };
  try {
    const parsed = JSON.parse(user.accessJson || "{}");
    access = {
      classes: Boolean(parsed.classes), recordings: Boolean(parsed.recordings), homeworks: Boolean(parsed.homeworks),
      quizzes: Boolean(parsed.quizzes), anatomy: Boolean(parsed.anatomy),
    };
  } catch { /* use the safe default */ }
  return {
    id: user.id,
    studentId: user.studentId || generatedStudentIdForUser(user.id),
    displayName: user.displayName,
    role: user.role,
    status: user.status,
    access,
  };
}
