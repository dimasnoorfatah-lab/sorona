import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { musicReleases, users } from "../drizzle/schema";
import type { InsertUser, User, MusicRelease } from "../drizzle/schema";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { ENV } from './_core/env';

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

// Explicit, development-only file store so local login/role flows can be tested
// without installing MySQL. Never activate this fallback in production.
type LocalData = { users: User[]; releases: MusicRelease[]; nextUserId: number; nextReleaseId: number };
const localStoreEnabled = () => process.env.NODE_ENV === "development" && process.env.SONORA_LOCAL_DEV_STORE !== "false";
const localStorePath = join(process.cwd(), ".local-data", "sonora-dev.json");
function readLocalData(): LocalData {
  mkdirSync(join(process.cwd(), ".local-data"), { recursive: true });
  if (!existsSync(localStorePath)) return { users: [], releases: [], nextUserId: 1, nextReleaseId: 1 };
  const data = JSON.parse(readFileSync(localStorePath, "utf8")) as LocalData;
  data.users = (data.users || []).map(user => ({ ...user, createdAt: new Date(user.createdAt), updatedAt: new Date(user.updatedAt), lastSignedIn: new Date(user.lastSignedIn) }));
  data.releases = (data.releases || []).map(release => ({ ...release, createdAt: new Date(release.createdAt), publishedAt: release.publishedAt ? new Date(release.publishedAt) : null }));
  data.nextUserId ||= data.users.reduce((max, user) => Math.max(max, user.id + 1), 1);
  data.nextReleaseId ||= data.releases.reduce((max, release) => Math.max(max, release.id + 1), 1);
  return data;
}
function writeLocalData(data: LocalData) {
  mkdirSync(join(process.cwd(), ".local-data"), { recursive: true });
  writeFileSync(localStorePath, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  try { chmodSync(localStorePath, 0o600); } catch { /* Windows controls ACLs separately. */ }
}

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (localStoreEnabled()) return null;
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  if (localStoreEnabled()) {
    const data = readLocalData();
    const current = data.users.find(item => item.openId === user.openId);
    const now = new Date();
    if (current) {
      if (user.name !== undefined) current.name = user.name ?? null;
      if (user.email !== undefined) current.email = user.email ?? null;
      if (user.loginMethod !== undefined) current.loginMethod = user.loginMethod ?? null;
      if (user.lastSignedIn !== undefined) current.lastSignedIn = user.lastSignedIn;
      if (user.role !== undefined) current.role = user.role;
      current.updatedAt = now;
    } else {
      data.users.push({ id: data.nextUserId++, openId: user.openId, name: user.name ?? null, email: user.email ?? null, passwordHash: user.passwordHash ?? null, loginMethod: user.loginMethod ?? null, role: user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user"), musicRole: user.musicRole ?? null, createdAt: now, updatedAt: now, lastSignedIn: user.lastSignedIn ?? now });
    }
    writeLocalData(data);
    return;
  }
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  if (localStoreEnabled()) return readLocalData().users.find(user => user.openId === openId);
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function setUserMusicRole(userId: number, musicRole: "listener" | "developer") {
  if (localStoreEnabled()) { const data = readLocalData(); const user = data.users.find(item => item.id === userId); if (!user) throw new Error("User not found"); user.musicRole = musicRole; user.updatedAt = new Date(); writeLocalData(data); return; }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ musicRole }).where(eq(users.id, userId));
}

export async function createMusicRelease(input: typeof musicReleases.$inferInsert) {
  if (localStoreEnabled()) { const data = readLocalData(); const row = { id: data.nextReleaseId++, creatorUserId: input.creatorUserId, title: input.title, artistName: input.artistName, genre: input.genre, releaseDate: input.releaseDate, status: input.status ?? "draft" as const, audioKey: input.audioKey, audioContentType: input.audioContentType, createdAt: new Date(), publishedAt: input.status === "published" ? new Date() : null }; data.releases.push(row); writeLocalData(data); return row; }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(musicReleases).values(input);
  const rows = await db.select().from(musicReleases).where(eq(musicReleases.audioKey, input.audioKey)).limit(1);
  if (!rows[0]) throw new Error("Created music release could not be read back");
  return rows[0];
}

export async function getMusicReleasesForUser(userId: number) {
  if (localStoreEnabled()) return readLocalData().releases.filter(release => release.creatorUserId === userId).sort((a,b) => b.createdAt.getTime()-a.createdAt.getTime());
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.select().from(musicReleases).where(eq(musicReleases.creatorUserId, userId)).orderBy(desc(musicReleases.createdAt));
}

export async function getPublicMusicReleases() {
  if (localStoreEnabled()) return readLocalData().releases.filter(release => release.status === "published").sort((a,b) => (b.publishedAt?.getTime() ?? 0)-(a.publishedAt?.getTime() ?? 0));
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.select().from(musicReleases).where(eq(musicReleases.status, "published")).orderBy(desc(musicReleases.publishedAt));
}

export async function getMusicReleaseById(id: number) {
  if (localStoreEnabled()) return readLocalData().releases.find(release => release.id === id);
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(musicReleases).where(eq(musicReleases.id, id)).limit(1);
  return rows[0];
}


export async function getUserByEmail(email: string) {
  if (localStoreEnabled()) return readLocalData().users.find(user => user.email?.toLowerCase() === email.toLowerCase());
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}

export async function getUserByUsername(username: string) {
  if (localStoreEnabled()) return readLocalData().users.find(user => user.name?.toLowerCase() === username.toLowerCase());
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.name, username)).limit(1);
  return rows[0];
}

export async function createEmailUser(input: { openId: string; email: string; name: string; passwordHash: string }) {
  if (localStoreEnabled()) { const data = readLocalData(); if (data.users.some(user => user.email?.toLowerCase() === input.email.toLowerCase())) throw new Error("Email already registered"); const now = new Date(); const user: User = { id: data.nextUserId++, ...input, loginMethod: "email", role: "user", musicRole: null, createdAt: now, updatedAt: now, lastSignedIn: now }; data.users.push(user); writeLocalData(data); return user; }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(users).values({ ...input, loginMethod: "email" });
  const rows = await db.select().from(users).where(eq(users.openId, input.openId)).limit(1);
  if (!rows[0]) throw new Error("Created user could not be read back");
  return rows[0];
}

export async function updateUserLastSignedIn(openId: string) {
  if (localStoreEnabled()) { const data = readLocalData(); const user = data.users.find(item => item.openId === openId); if (user) { user.lastSignedIn = new Date(); user.updatedAt = new Date(); writeLocalData(data); } return; }
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.openId, openId));
}
