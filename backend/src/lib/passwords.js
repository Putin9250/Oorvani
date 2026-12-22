import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const sha = (s) => createHash("sha256").update(s).digest("hex");
// Passwords that were once committed to the repository. Only the fingerprint is stored here.
const LEAKED = new Set(["023a6a8c80d3f66850cabae45707eec299f62c062bd504adcdc18b053bfd7113"]);
const COMMON = /^(?:password|admin|administrator|oorvani|welcome|qwerty|letmein|changeme|default|secret|test|user|login|india|shop|store|[\W_\d])*$/i;

/** Returns the reason a password is not acceptable, or "" when it is fine. */
export function weakReason(pw, min = 12) {
  pw = String(pw || "");
  if (pw.length < min) return `Use at least ${min} characters.`;
  if (LEAKED.has(sha(pw))) return "This password has been exposed before. Choose a different one.";
  if (COMMON.test(pw)) return "This password is easy to guess. Mix unrelated words, numbers and symbols.";
  if (new Set(pw).size < 6) return "This password repeats too few characters.";
  return "";
}

/** scrypt$salt$hash (Node built-in, so there is nothing extra to install). */
export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(String(pw), salt, 32).toString("hex")}`;
}
export function verifyPassword(pw, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const a = scryptSync(String(pw || ""), Buffer.from(salt, "hex"), 32), b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export const fingerprint = (s) => sha("oorvani-session:" + s).slice(0, 16);
