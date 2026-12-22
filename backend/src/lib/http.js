export function httpError(status, message, extra) {
  const e = new Error(message);
  e.status = status;
  if (extra) e.extra = extra;
  return e;
}
/** Wraps an async route so every rejection reaches the error handler. */
export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const str = (v, max = 200) => (v === null || v === undefined || typeof v === "object" ? "" : String(v)).trim().slice(0, max);
export const slugOf = (s) => str(s, 200).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const isEmail = (s) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(s) && s.length <= 120;
export const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const num = (v, lo = 0, hi = 1e7) => Math.min(hi, Math.max(lo, Number(v) || 0));
