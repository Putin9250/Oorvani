import { createPublicKey } from "node:crypto";
import { timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { config } from "../config.js";

let keyPromise;
function publicKey() {
  // CLERK_JWT_KEY is the PEM public key from Clerk Dashboard > API keys > "JWT public key".
  keyPromise ??= Promise.resolve(createPublicKey(config.clerk.jwtKey));
  return keyPromise;
}

/** Verifies a Clerk session token locally (no network call). Returns the Clerk user id or null. */
export async function verifyClerkToken(token) {
  if (!token || !config.clerk.jwtKey) return null;
  try {
    const { payload } = await jwtVerify(token, await publicKey(), config.clerk.issuer ? { issuer: config.clerk.issuer } : {});
    return payload.sub || null;
  } catch {
    return null;
  }
}

const bearer = (req) => (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

/** Attaches req.userId when a valid token is sent; guests continue with null. */
export async function optionalUser(req, _res, next) {
  req.userId = await verifyClerkToken(bearer(req));
  next();
}

export async function requireUser(req, res, next) {
  req.userId = await verifyClerkToken(bearer(req));
  if (!req.userId) return res.status(401).json({ error: "Please sign in." });
  next();
}

/** Admin endpoints are protected with the STOREFRONT_ADMIN_KEY header (x-admin-key). */
const safeEq = (x, y) => {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && timingSafeEqual(a, b);
};
const secret = () => new TextEncoder().encode("admin-session:" + config.adminKey);

/** Checks ADMIN_EMAIL / ADMIN_PASSWORD (from env) and returns a 12-hour session token, or null. */
export async function adminLogin(email, password) {
  if (!config.adminEmail || !config.adminPassword || !config.adminKey) return null;
  const okEmail = safeEq(String(email || "").trim().toLowerCase(), config.adminEmail);
  const okPass = safeEq(password || "", config.adminPassword);
  if (!(okEmail && okPass)) return null;
  return new SignJWT({ role: "admin" }).setProtectedHeader({ alg: "HS256" }).setSubject(config.adminEmail).setExpirationTime("12h").sign(secret());
}

/** Accepts the admin session token (Authorization: Bearer ...) or, for scripts, the x-admin-key header. */
export async function requireAdmin(req, res, next) {
  if (config.adminKey && safeEq(req.headers["x-admin-key"] || "", config.adminKey)) return next();
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (m) {
    try {
      const { payload } = await jwtVerify(m[1], secret());
      if (payload.role === "admin") return next();
    } catch { /* fall through */ }
  }
  res.status(401).json({ error: "Please sign in again." });
}
