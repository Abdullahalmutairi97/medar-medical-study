const studentIdPattern = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;

export function normalizeStudentId(value: unknown) {
  return String(value ?? "").trim().toUpperCase();
}

export function isValidStudentId(value: string) {
  return studentIdPattern.test(value);
}

export function internalEmailForStudentId(studentId: string) {
  return `student-${studentId.toLowerCase()}@medar.local`;
}

export function generatedStudentIdForUser(userId: number) {
  return `MEDAR-${String(userId).padStart(4, "0")}`;
}

export function generatedStudentIdForIdentity(authUserId: string) {
  const suffix = authUserId.replace(/[^a-z0-9]/gi, "").slice(-12).toUpperCase();
  return `CHATGPT-${suffix || crypto.randomUUID().slice(0, 12).toUpperCase()}`;
}
