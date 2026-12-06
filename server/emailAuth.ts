import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Express, Request, Response } from "express";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import * as db from "./db";

const scrypt = promisify(scryptCallback);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^[A-Za-z0-9_.]{3,30}$/;
const attempts = new Map<string, { count: number; expires: number }>();
const normalizeEmail = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";
async function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}
async function verifyPassword(password: string, stored: string) {
  const [algorithm, salt, hash] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !hash) return false;
  const actual = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function rateLimited(ip: string) {
  const now = Date.now();
  const prior = attempts.get(ip);
  if (!prior || prior.expires < now) { attempts.set(ip, { count: 1, expires: now + 15 * 60_000 }); return false; }
  prior.count++;
  return prior.count > 20;
}

export function registerEmailAuthRoutes(app: Express) {
  const authenticate = async (req: Request, res: Response, mode: "login" | "register") => {
    const ip = req.ip || "unknown";
    if (rateLimited(ip)) return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." });
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (!emailPattern.test(email) || email.length > 320 || typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "Masukkan email valid dan password 8–128 karakter." });
    }
    const localDevStore = process.env.NODE_ENV === "development" && process.env.SONORA_LOCAL_DEV_STORE !== "false";
    if (!process.env.DATABASE_URL && !localDevStore) {
      return res.status(503).json({ error: "Database belum dikonfigurasi. Untuk preview lokal, aktifkan SONORA_LOCAL_DEV_STORE; untuk MySQL, nyalakan MySQL lalu jalankan pnpm db:migrate." });
    }
    if (!process.env.MANUS_JWT_SECRET || !process.env.MANUS_PROJECT_ID) {
      return res.status(503).json({ error: "Secret sesi belum dikonfigurasi. Lengkapi MANUS_JWT_SECRET dan MANUS_PROJECT_ID di file .env." });
    }
    try {
      let user = await db.getUserByEmail(email);
      if (mode === "register") {
        if (user) return res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk." });
        if (!usernamePattern.test(username)) return res.status(400).json({ error: "Username 3–30 karakter: huruf, angka, titik, atau garis bawah." });
        if (await db.getUserByUsername(username)) return res.status(409).json({ error: "Username sudah dipakai. Pilih username lain." });
        const openId = `email_${createHash("sha256").update(email).digest("hex").slice(0, 58)}`;
        user = await db.createEmailUser({ openId, email, name: username, passwordHash: await hashPassword(password) });
      } else {
        if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
          return res.status(401).json({ error: "Email atau password tidak cocok." });
        }
        await db.updateUserLastSignedIn(user.openId);
      }
      if (!user) return res.status(500).json({ error: "Akun tidak dapat dibuat. Coba lagi." });
      const token = await sdk.createSessionToken(user.openId, { name: user.name || email });
      res.cookie(COOKIE_NAME, token, { ...getSessionCookieOptions(req), maxAge: ONE_YEAR_MS });
      return res.json({ success: true });
    } catch (error) {
      console.error("[Email auth] Request failed:", error instanceof Error ? error.message : "unknown error");
      return res.status(503).json({ error: "MySQL belum dapat diakses atau migrasi database belum dijalankan. Periksa MySQL dan jalankan pnpm db:migrate." });
    }
  };
  app.post("/api/auth/register", (req, res) => { void authenticate(req, res, "register"); });
  app.post("/api/auth/login", (req, res) => { void authenticate(req, res, "login"); });
}
