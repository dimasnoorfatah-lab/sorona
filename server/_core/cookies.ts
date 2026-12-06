import type { CookieOptions, Request } from "express";

// Browsers reject SameSite=None cookies that are not Secure, and Secure cookies
// are not stored over plain http. Use the strict cross-site settings only when
// the request is HTTPS (Preview/production); plain http (localhost) gets Lax so
// the session cookie is actually saved during local development.
export function getSessionCookieOptions(req: Request): CookieOptions {
  const forwardedProto = req.headers["x-forwarded-proto"];
  const forwarded = typeof forwardedProto === "string" ? forwardedProto.split(",")[0].trim() : "";
  const isHttps = req.secure || forwarded === "https";
  return isHttps
    ? { httpOnly: true, path: "/", sameSite: "none", secure: true }
    : { httpOnly: true, path: "/", sameSite: "lax", secure: false };
}
