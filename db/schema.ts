import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    authUserId: text("auth_user_id"),
    email: text("email").notNull(),
    displayName: text("display_name").notNull().default("طالب الطب"),
    role: text("role").notNull().default("student"),
    status: text("status").notNull().default("pending"),
    accessJson: text("access_json").notNull().default('{"classes":false,"recordings":false,"homeworks":false,"quizzes":false,"anatomy":false}'),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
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
