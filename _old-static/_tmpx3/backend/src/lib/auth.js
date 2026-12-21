import { createPublicKey } from "node:crypto";
import { timingSafeEqual } from "node:crypto";
import { jwtVerify } from "jose";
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
export function requireAdmin(req, res, next) {
  const given = Buffer.from(String(req.headers["x-admin-key"] || ""));
  const real = Buffer.from(config.adminKey || "");
  if (!real.length || given.length !== real.length || !timingSafeEqual(given, real)) {
    return res.status(401).json({ error: "Invalid admin key." });
  }
  next();
}
