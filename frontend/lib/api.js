// Reads the backend. The answers are cached for 30 seconds, and thrown away at once when something is saved in the admin.
export const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5050").replace(/\/$/, "");
const building = process.env.NEXT_PHASE === "phase-production-build", wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Returns { status, data }. data is null for "not found".
 * When the backend cannot be reached this throws on purpose: Next.js then keeps showing the last good version of the page,
 * instead of replacing it with old or empty content. A free Render backend can need a minute to wake up, so it waits.
 */
export async function apiRaw(path) {
  const until = Date.now() + (building ? 180_000 : 75_000);
  for (let n = 0; ; n++) {
    let why;
    try {
      const r = await fetch(API + path, { next: { revalidate: 30, tags: ["store"] }, signal: AbortSignal.timeout(60_000) });
      if (r.ok) return { status: r.status, data: await r.json() };
      if (r.status < 500 && r.status !== 429) return { status: r.status, data: null, body: await r.json().catch(() => null) };
      why = "it answered " + r.status;
    } catch (e) { why = e.cause?.code || e.message; }
    if (Date.now() > until) throw new Error(`The backend at ${API} could not be reached (${why}). Start it, or check NEXT_PUBLIC_API_URL.`);
    await wait(Math.min(8000, 700 * 2 ** n));
  }
}
export const api = async (path) => (await apiRaw(path)).data;

const EMPTY = { siteName: "Oorvani", store: { brand: "Oorvani" }, social: {}, delivery: {}, payments: { codEnabled: true }, features: {}, policies: {}, sizeGuides: [], home: {}, robotsDisallow: [], emailEnabled: false };
export async function getSettings() {
  const s = (await api("/api/settings")) || {}, out = { ...EMPTY, ...s };
  for (const g of ["store", "social", "delivery", "payments", "features", "policies"]) out[g] = { ...EMPTY[g], ...(s[g] || {}) };
  return out;
}
export async function getSeoMap() { return Object.fromEntries(((await api("/api/seo"))?.items || []).map((i) => [i.path, i])); }
export const getPosts = async () => (await api("/api/posts"))?.items || [];
export const getPost = (slug) => api("/api/posts/" + encodeURIComponent(slug));
export const getFields = async () => (await api("/api/fields"))?.items || [];
export const getReviews = async (slug) => (await api("/api/reviews/" + encodeURIComponent(slug))) || { items: [], count: 0, average: 0 };

/** Applies the admin's SEO texts and the site defaults on top of a page's own metadata. */
export async function withSeo(meta, route) {
  const [map, set] = await Promise.all([getSeoMap(), getSettings()]), o = map[route];
  const m = { ...meta, openGraph: { url: route, type: "website", ...(meta.openGraph || {}) } }, og = m.openGraph;
  if (!m.description && set.defaultDescription) m.description = set.defaultDescription;
  og.siteName = set.siteName; og.locale = "en_IN";
  og.title ||= typeof m.title === "string" ? m.title : m.title?.absolute; og.description ||= m.description;
  if (o) {
    if (o.title) { m.title = { absolute: o.title }; og.title = o.title; }
    if (o.description) { m.description = o.description; og.description = o.description; }
    if (o.ogImage) og.images = [o.ogImage];
    if (o.noindex) m.robots = { index: false, follow: false };
  }
  m.alternates = { canonical: o?.canonical || m.alternates?.canonical || route };
  if (!og.images?.length) og.images = [set.defaultOgImage || { url: "/assets/share.jpg", width: 1200, height: 630 }];
  m.twitter = { card: "summary_large_image", title: og.title, description: og.description, images: og.images };
  return m;
}
