// Server-side readers for content managed in the admin panel (blog posts, SEO overrides, global SEO defaults).
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");

async function api(p) {
  try {
    const r = await fetch(API + p, { next: { revalidate: 30 } });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
export const getPosts = async () => (await api("/api/posts"))?.items || [];
export const getPost = (slug) => api("/api/posts/" + encodeURIComponent(slug));
export const getProduct = (slug) => api("/api/products/" + encodeURIComponent(slug));
export const getSettings = async () => (await api("/api/settings")) || {};
export async function getSeoMap() {
  const items = (await api("/api/seo"))?.items || [];
  return Object.fromEntries(items.map((i) => [i.path, i]));
}

/** Applies the admin's per-page SEO override and the global defaults on top of generated metadata. */
export async function withSeo(meta, route) {
  const [map, set] = await Promise.all([getSeoMap(), getSettings()]);
  const o = map[route], m = { ...meta, openGraph: { ...(meta.openGraph || {}) } };
  if (!m.description && set.defaultDescription) m.description = set.defaultDescription;
  if (set.siteName) m.openGraph.siteName = set.siteName;
  if (set.defaultOgImage && !m.openGraph.images) m.openGraph.images = [set.defaultOgImage];
  if (o) {
    if (o.title) { m.title = { absolute: o.title }; m.openGraph.title = o.title; }
    if (o.description) { m.description = o.description; m.openGraph.description = o.description; }
    if (o.canonical) m.alternates = { canonical: o.canonical };
    if (o.ogImage) m.openGraph.images = [o.ogImage];
    if (o.noindex) m.robots = { index: false, follow: false };
  }
  return m;
}
