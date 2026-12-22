import { Router } from "express";
import { readFileSync } from "node:fs";
import { Post } from "../models/Post.js";
import { SeoEntry } from "../models/SeoEntry.js";
import { sanitizeHtml } from "../lib/sanitize.js";
import { str as cut, slugOf } from "../lib/http.js";

// Blog posts and SEO texts (mounted under /api/admin, after the sign-in check).
const r = Router();
const str = (v, max = 500) => cut(v, max);

// ---- Blog ----
function postBody(b) {
  const out = {};
  if (b.title !== undefined) out.title = str(b.title, 200);
  if (b.slug !== undefined) out.slug = slugOf(b.slug);
  for (const k of ["excerpt", "image", "imageAlt", "author", "category"]) if (b[k] !== undefined) out[k] = str(b[k], k === "excerpt" ? 600 : 300);
  if (b.content !== undefined) out.content = sanitizeHtml(String(b.content ?? ""));
  if (b.tags !== undefined) out.tags = (Array.isArray(b.tags) ? b.tags : String(b.tags).split(",")).map((t) => str(t, 40)).filter(Boolean).slice(0, 20);
  if (b.takeaways !== undefined) out.takeaways = (Array.isArray(b.takeaways) ? b.takeaways : []).map((t) => str(t, 300)).filter(Boolean).slice(0, 8);
  if (b.faqs !== undefined) out.faqs = (Array.isArray(b.faqs) ? b.faqs : []).map((f) => ({ q: str(f?.q, 300), a: str(f?.a, 1500) })).filter((f) => f.q && f.a).slice(0, 20);
  if (b.products !== undefined) out.products = (Array.isArray(b.products) ? b.products : []).map((x) => slugOf(x)).filter(Boolean).slice(0, 8);
  if (b.related !== undefined) out.related = (Array.isArray(b.related) ? b.related : []).map((x) => slugOf(x)).filter(Boolean).slice(0, 6);
  if (b.status !== undefined) out.status = b.status === "published" ? "published" : "draft";
  if (b.featured !== undefined) out.featured = !!b.featured;
  if (b.publishedAt !== undefined) out.publishedAt = b.publishedAt ? new Date(b.publishedAt) : null;
  if (b.seo && typeof b.seo === "object") {
    for (const k of ["title", "description", "canonical", "ogTitle", "ogDescription", "ogImage"]) if (b.seo[k] !== undefined) out["seo." + k] = str(b.seo[k], 500);
    if (b.seo.noindex !== undefined) out["seo.noindex"] = !!b.seo.noindex;
  }
  if (out.publishedAt && isNaN(out.publishedAt)) delete out.publishedAt;
  return out;
}
r.get("/posts", async (_q, res, n) => { try { res.json({ items: await Post.find().select("-content").sort({ createdAt: -1 }).lean() }); } catch (e) { n(e); } });
r.get("/posts/:slug", async (req, res, n) => {
  try { const p = await Post.findOne({ slug: String(req.params.slug) }).lean(); p ? res.json(p) : res.status(404).json({ error: "Not found" }); } catch (e) { n(e); }
});
r.post("/posts", async (req, res, n) => {
  try {
    const b = postBody(req.body);
    if (!b.title) return res.status(400).json({ error: "A title is required." });
    b.slug = b.slug || slugOf(b.title);
    if (!b.slug) return res.status(400).json({ error: "A URL slug is required." });
    if (b.status === "published" && !b.publishedAt) b.publishedAt = new Date();
    const flat = { seo: {} };
    for (const [k, v] of Object.entries(b)) k.startsWith("seo.") ? (flat.seo[k.slice(4)] = v) : (flat[k] = v);
    res.status(201).json(await Post.create(flat));
  } catch (e) { n(e); }
});
r.put("/posts/:slug", async (req, res, n) => {
  try {
    const b = postBody(req.body);
    const cur = await Post.findOne({ slug: String(req.params.slug) });
    if (!cur) return res.status(404).json({ error: "Not found" });
    if ((b.status || cur.status) === "published" && !(b.publishedAt || cur.publishedAt)) b.publishedAt = new Date();
    cur.set(b);
    if (cur.status === "published" && !cur.publishedAt) cur.publishedAt = new Date();
    await cur.save();
    res.json(cur);
  } catch (e) { n(e); }
});
// Copies the sample stories that shipped with the site into the database so they can be edited here. Existing posts are never overwritten.
r.post("/posts/seed-samples", async (_q, res, n) => {
  try {
    const items = JSON.parse(readFileSync(new URL("../../seed/posts.json", import.meta.url), "utf8"));
    const have = new Set((await Post.find({ slug: { $in: items.map((x) => x.slug) } }).select("slug").lean()).map((x) => x.slug));
    const fresh = items.filter((x) => !have.has(x.slug)).map((x) => ({ ...x, content: sanitizeHtml(x.content) }));
    if (fresh.length) await Post.insertMany(fresh);
    res.json({ added: fresh.length });
  } catch (e) { n(e); }
});
r.delete("/posts/:slug", async (req, res, n) => { try { await Post.deleteOne({ slug: req.params.slug }); res.json({ ok: true }); } catch (e) { n(e); } });

// ---- SEO overrides (per public path) and global defaults ----
r.get("/seo", async (_q, res, n) => { try { res.json({ items: await SeoEntry.find().lean() }); } catch (e) { n(e); } });
r.put("/seo", async (req, res, n) => {
  try {
    const path = str(req.body.path, 300);
    if (!path.startsWith("/")) return res.status(400).json({ error: "Page path must start with /" });
    const set = { title: str(req.body.title, 200), description: str(req.body.description, 400), canonical: str(req.body.canonical, 400), ogImage: str(req.body.ogImage, 500), noindex: !!req.body.noindex };
    res.json(await SeoEntry.findOneAndUpdate({ path }, set, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }));
  } catch (e) { n(e); }
});
r.delete("/seo", async (req, res, n) => { try { await SeoEntry.deleteOne({ path: String(req.query.path || "") }); res.json({ ok: true }); } catch (e) { n(e); } });

export default r;
