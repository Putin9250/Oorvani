import { createPublicKey, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { config } from "../config.js";
import { fingerprint, verifyPassword, weakReason } from "./passwords.js";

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

/* ---------- admin ---------- */
const COOKIE = "oorvani_admin", HOURS = 12;
const safeEq = (x, y) => {
  const a = Buffer.from(String(x)), b = Buffer.from(String(y));
  return a.length === b.length && timingSafeEqual(a, b);
};
const secret = () => new TextEncoder().encode("admin-session:" + config.adminKey);
// Changing the password (or its hash) on the server signs out every session of the main account.
const envSession = () => fingerprint(config.adminEmail + "|" + config.adminPassword + "|" + config.adminPasswordHash);

/** Why the main account may not be used in production, or "" when it is fine. */
export function mainAccountProblem() {
  if (!config.adminEmail || (!config.adminPassword && !config.adminPasswordHash)) return "ADMIN_EMAIL and ADMIN_PASSWORD_HASH are not set";
  if (!config.adminKey) return "STOREFRONT_ADMIN_KEY is missing";
  if (config.allowWeakAdmin) return ""; // ALLOW_WEAK_ADMIN=1: the owner chose to allow a simple password for now
  if (config.adminKey.length < 16) return "STOREFRONT_ADMIN_KEY is shorter than 16 characters";
  return config.adminPasswordHash ? "" : weakReason(config.adminPassword, 16);
}

const issue = () => new SignJWT({ s: envSession() }).setProtectedHeader({ alg: "HS256" }).setSubject("main").setIssuedAt().setExpirationTime(HOURS + "h").sign(secret());
const owner = () => ({ id: "main", email: config.adminEmail });

/** Returns { token, user } or null. There is one admin account, set on the server (ADMIN_EMAIL and ADMIN_PASSWORD_HASH). */
export async function adminLogin(email, password) {
  email = String(email || "").trim().toLowerCase(); password = String(password || "");
  if (!config.adminKey || !config.adminEmail || !safeEq(email, config.adminEmail)) return null;
  const ok = config.adminPasswordHash ? verifyPassword(password, config.adminPasswordHash) : !!config.adminPassword && safeEq(password, config.adminPassword);
  return ok ? { token: await issue(), user: owner() } : null;
}

export const setSession = (res, token) => res.cookie(COOKIE, token, { httpOnly: true, secure: config.production, sameSite: "strict", path: "/api", maxAge: HOURS * 3600_000 });
export const clearSession = (res) => res.clearCookie(COOKIE, { httpOnly: true, secure: config.production, sameSite: "strict", path: "/api" });
const readCookie = (req) => (req.headers.cookie || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === COOKIE)?.[1] || "";

async function readAdmin(req) {
  if (config.adminKey && safeEq(req.headers["x-admin-key"] || "", config.adminKey)) return { id: "script", email: "script" };
  const token = readCookie(req);
  if (!token || !config.adminKey) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.sub === "main" && payload.s === envSession() && !(config.production && mainAccountProblem()) ? owner() : null;
  } catch { return null; }
}

/** Every admin route needs a session cookie (or, for scripts, the x-admin-key header). */
export async function requireAdmin(req, res, next) {
  try {
    const a = await readAdmin(req);
    if (!a) return res.status(401).json({ error: "Please sign in again." });
    // Another website cannot add this header, so it cannot use a signed-in admin's cookie.
    if (a.id !== "script" && !["GET", "HEAD"].includes(req.method) && req.headers["x-oorvani-admin"] !== "1") return res.status(403).json({ error: "This request was blocked for safety. Refresh the page and try again." });
    req.admin = a;
    next();
  } catch (e) { next(e); }
}
