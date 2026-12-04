import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { COOKIE_NAME, GOOGLE_REDIRECT_COOKIE, GOOGLE_STATE_COOKIE, ONE_YEAR_MS, SONORA_GOOGLE_SESSION_COOKIE } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const STATE_MAX_AGE_MS = 10 * 60 * 1000;

type GoogleTokenResponse = { access_token?: string; token_type?: string; expires_in?: number };
type GoogleUserInfo = { sub?: string; email?: string; email_verified?: boolean; name?: string };

function firstHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.split(",")[0]?.trim();
}

function forwardedOrigin(req: Request): string {
  const forwardedHost = firstHeader(req.headers["x-forwarded-host"]);
  const forwardedProto = firstHeader(req.headers["x-forwarded-proto"]);
  const originHeader = req.get("origin");

  if (originHeader) {
    let origin: URL;
    try {
      origin = new URL(originHeader);
    } catch {
      throw new Error("Invalid browser origin");
    }
    if (origin.origin !== originHeader || origin.username || origin.password) {
      throw new Error("Invalid browser origin");
    }
    if (forwardedHost && forwardedHost.toLowerCase() !== origin.host.toLowerCase()) {
      throw new Error("Browser origin does not match forwarded host");
    }
    if (forwardedProto && `${forwardedProto}:` !== origin.protocol) {
      throw new Error("Browser origin does not match forwarded protocol");
    }
    if (origin.protocol !== "https:" && origin.hostname !== "localhost" && origin.hostname !== "127.0.0.1") {
      throw new Error("HTTPS is required for Google sign-in");
    }
    return origin.origin;
  }

  const host = forwardedHost ?? req.get("host");
  const protocol = forwardedProto ?? req.protocol;
  if (!host || (protocol !== "https" && protocol !== "http")) throw new Error("Public application origin is unavailable");
  const origin = new URL(`${protocol}://${host}`);
  if (origin.protocol !== "https:" && origin.hostname !== "localhost" && origin.hostname !== "127.0.0.1") {
    throw new Error("HTTPS is required for Google sign-in");
  }
  return origin.origin;
}

function cookieOptions(req: Request) {
  // Preview is public HTTPS even when the development process receives HTTP.
  const publicOrigin = forwardedOrigin(req);
  const secure = publicOrigin.startsWith("https://");
  return { httpOnly: true, path: "/" as const, sameSite: secure ? "none" as const : "lax" as const, secure };
}

function equalState(actual: string | undefined, expected: string | undefined): boolean {
  if (!actual || !expected) return false;
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function redirectWithError(res: Response, code: string) {
  res.redirect(302, `/?authError=${encodeURIComponent(code)}`);
}

export function registerGoogleOAuthRoutes(app: Express) {
  app.post("/api/google/start", (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
      res.status(503).json({ error: "Google sign-in is not configured" });
      return;
    }

    try {
      const origin = forwardedOrigin(req);
      const redirectUri = `${origin}/api/google/callback`;
      const state = randomBytes(32).toString("hex");
      const options = { ...cookieOptions(req), maxAge: STATE_MAX_AGE_MS };
      res.cookie(GOOGLE_STATE_COOKIE, state, options);
      res.cookie(GOOGLE_REDIRECT_COOKIE, redirectUri, options);

      const authorization = new URL(GOOGLE_AUTH_URL);
      authorization.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account",
      }).toString();
      res.setHeader("Cache-Control", "no-store");
      res.json({ authorizationUrl: authorization.toString() });
    } catch (error) {
      console.warn("[Google OAuth] Could not start sign-in:", error instanceof Error ? error.message : "invalid origin");
      res.status(400).json({ error: "Google sign-in could not be started for this origin" });
    }
  });

  app.get("/api/google/callback", async (req: Request, res: Response) => {
    const cookies = parseCookieHeader(req.headers.cookie ?? "");
    const state = typeof req.query.state === "string" ? req.query.state : undefined;
    const code = typeof req.query.code === "string" ? req.query.code : undefined;
    const expectedState = cookies[GOOGLE_STATE_COOKIE];
    const redirectUri = cookies[GOOGLE_REDIRECT_COOKIE];
    let options: ReturnType<typeof getSessionCookieOptions>;
    try {
      options = cookieOptions(req);
    } catch {
      res.status(400).send("Asal callback Google tidak valid.");
      return;
    }

    res.clearCookie(GOOGLE_STATE_COOKIE, options);
    res.clearCookie(GOOGLE_REDIRECT_COOKIE, options);

    if (!equalState(state, expectedState) || !redirectUri || !code) {
      res.status(403).send("Permintaan login Google tidak valid atau sudah kedaluwarsa.");
      return;
    }

    try {
      const origin = forwardedOrigin(req);
      const savedOrigin = new URL(redirectUri).origin;
      if (savedOrigin !== origin || !redirectUri.endsWith("/api/google/callback")) {
        res.status(403).send("Callback Google tidak cocok dengan sesi yang dimulai.");
        return;
      }

      const clientId = process.env.GOOGLE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
      if (!clientId || !clientSecret) {
        redirectWithError(res, "google_unavailable");
        return;
      }

      const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
        }),
      });
      const token = (await tokenResponse.json().catch(() => ({}))) as GoogleTokenResponse;
      if (!tokenResponse.ok || !token.access_token) {
        console.warn("[Google OAuth] Token exchange failed with status", tokenResponse.status);
        redirectWithError(res, "google_failed");
        return;
      }

      const userResponse = await fetch(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${token.access_token}` },
      });
      const profile = (await userResponse.json().catch(() => ({}))) as GoogleUserInfo;
      if (!userResponse.ok || !profile.sub || !profile.email || profile.email_verified !== true) {
        console.warn("[Google OAuth] Userinfo was incomplete or email was not verified");
        redirectWithError(res, "google_unverified");
        return;
      }

      // Keep Google and Manus identities separate; never account-link by email alone.
      const openId = createHash("sha256").update(`sonora-google-v1:${profile.sub}`).digest("hex");
      const name = profile.name?.trim() || profile.email.split("@")[0] || "Pengguna Sonora";
      await db.upsertUser({
        openId,
        name,
        email: profile.email,
        loginMethod: "google",
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(openId, { name, expiresInMs: ONE_YEAR_MS });
      const sessionOptions = getSessionCookieOptions(req);
      res.clearCookie(COOKIE_NAME, { ...sessionOptions, maxAge: -1 });
      res.cookie(SONORA_GOOGLE_SESSION_COOKIE, sessionToken, { ...sessionOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[Google OAuth] Callback failed:", error instanceof Error ? error.message : "unknown error");
      redirectWithError(res, "google_failed");
    }
  });
}
