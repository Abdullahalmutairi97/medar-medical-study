import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    authUserId: text("auth_user_id"),
    studentId: text("student_id"),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    passwordSalt: text("password_salt"),
    displayName: text("display_name").notNull().default("طالب الطب"),
    role: text("role").notNull().default("student"),
    status: text("status").notNull().default("pending"),
    accessJson: text("access_json").notNull().default('{"classes":false,"recordings":false,"homeworks":false,"quizzes":false,"anatomy":false}'),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
    studentIdIdx: uniqueIndex("users_student_id_idx").on(table.studentId),
    authUserIdx: uniqueIndex("users_auth_user_id_idx").on(table.authUserId),
  })
);

export const content = sqliteTable("content", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  externalUrl: text("external_url"),
  fileKey: text("file_key"),
  quizJson: text("quiz_json"),
  dueAt: text("due_at"),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  createdBy: integer("created_by"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const notes = sqliteTable(
  "notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    fileKey: text("file_key"),
    fileName: text("file_name"),
    fileType: text("file_type"),
    fileSize: integer("file_size"),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    createdAtIdx: index("notes_created_at_idx").on(table.createdAt),
  })
);

export const sessions = sqliteTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: integer("user_id").notNull(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    userIdx: index("sessions_user_id_idx").on(table.userId),
    expiresIdx: index("sessions_expires_at_idx").on(table.expiresAt),
  })
);
