// Public address of the storefront. Used for canonical links, the sitemap, robots.txt, structured data and sharing.
const local = (u) => !u || /\/\/(localhost|127\.|0\.0\.0\.0)/.test(u);
const given = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
// On Render the service's own address is known, so a forgotten or "localhost" setting can never leak into Google.
export const SITE_URL = (local(given) && process.env.RENDER_EXTERNAL_URL ? process.env.RENDER_EXTERNAL_URL : given || "http://localhost:3000").replace(/\/$/, "");
if (process.env.RENDER && local(SITE_URL)) throw new Error("NEXT_PUBLIC_SITE_URL is missing or points to localhost. Set it to the public address of the storefront and deploy again.");
export const abs = (u) => (/^https?:/i.test(u) ? u : SITE_URL + (u.startsWith("/") ? u : "/" + u));
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
/** JSON that is safe inside a <script> tag. */
export const safeJson = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
