import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  passwordHash: varchar("passwordHash", { length: 160 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  musicRole: mysqlEnum("musicRole", ["listener", "developer"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const musicReleases = mysqlTable("music_releases", {
  id: int("id").autoincrement().primaryKey(),
  creatorUserId: int("creatorUserId").notNull().references(() => users.id),
  title: varchar("title", { length: 160 }).notNull(),
  artistName: varchar("artistName", { length: 160 }).notNull(),
  genre: varchar("genre", { length: 80 }).notNull(),
  releaseDate: varchar("releaseDate", { length: 10 }).notNull(),
  status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  audioKey: varchar("audioKey", { length: 512 }).notNull(),
  audioContentType: varchar("audioContentType", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  publishedAt: timestamp("publishedAt"),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// TODO: Add your tables here
export type MusicRelease = typeof musicReleases.$inferSelect;
