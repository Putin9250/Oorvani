import { Router } from "express";
import { readFileSync } from "node:fs";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { FieldDef } from "../models/FieldDef.js";
import { Post } from "../models/Post.js";
import { SeoEntry } from "../models/SeoEntry.js";
import { Setting } from "../models/Setting.js";
import { Media } from "../models/Media.js";
import { withVariants } from "../lib/variants.js";
import { releaseStock } from "./orders.js";
import { sanitizeHtml } from "../lib/sanitize.js";
import rateLimit from "express-rate-limit";
import { adminLogin, requireAdmin } from "../lib/auth.js";

// Everything here needs the x-admin-key header. The admin panel UI (next phase) calls these endpoints.
const r = Router();
// Public: email + password from ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env. Limited to 10 tries per 15 minutes.
r.post("/login", rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false }), async (req, res, n) => {
  try {
    const token = await adminLogin(req.body.email, req.body.password);
    token ? res.json({ token }) : res.status(401).json({ error: "Email or password is not correct." });
  } catch (e) { n(e); }
});
r.use(requireAdmin);
r.get("/ping", (_q, res) => res.json({ ok: true }));

const FIELDS = ["slug", "name", "category", "categoryLabel", "price", "mrp", "images", "colours", "sizes", "sizePrices", "stock", "variants", "active", "description", "attrs"];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

r.get("/products", async (_q, res, n) => { try { res.json({ items: await Product.find({ slug: { $type: "string", $ne: "" } }).sort({ createdAt: 1 }).lean() }); } catch (e) { n(e); } });
r.post("/products", async (req, res, n) => { try { res.status(201).json(await Product.create(withVariants(pick(req.body), null))); } catch (e) { n(e); } });
r.put("/products/:slug", async (req, res, n) => {
  try {
    const set = pick(req.body), cur = await Product.findOne({ slug: req.params.slug }).lean();
    if (!cur) return res.status(404).json({ error: "Not found" });
    const p = await Product.findOneAndUpdate({ slug: req.params.slug }, withVariants(set, cur), { new: true, runValidators: true });
    p ? res.json(p) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});
// Soft delete (hides the product) by default; ?hard=1 removes it for good.
r.delete("/products/:slug", async (req, res, n) => {
  try {
    if (req.query.hard === "1") await Product.deleteOne({ slug: req.params.slug });
    else await Product.updateOne({ slug: req.params.slug }, { active: false });
    res.json({ ok: true });
  } catch (e) { n(e); }
});

// Custom product fields (dynamic schema): the admin form and product page render whatever is defined here.
const TYPES = ["text", "textarea", "number", "select", "boolean"];
r.get("/fields", async (_q, res, n) => { try { res.json({ items: await FieldDef.find().sort({ order: 1, createdAt: 1 }).lean() }); } catch (e) { n(e); } });
r.post("/fields", async (req, res, n) => {
  try {
    const b = req.body, key = String(b.key || b.label || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (!key || !b.label) return res.status(400).json({ error: "Field name is required." });
    if (!TYPES.includes(b.type)) return res.status(400).json({ error: "Unknown field type." });
    const f = await FieldDef.create({ key, label: String(b.label).trim(), type: b.type, options: Array.isArray(b.options) ? b.options.map(String).filter(Boolean) : [], showOnPdp: b.showOnPdp !== false, order: Number(b.order) || 0 });
    res.status(201).json(f);
  } catch (e) { n(e); }
});
r.put("/fields/:key", async (req, res, n) => {
  try {
    const b = req.body, set = {};
    if (b.label) set.label = String(b.label).trim();
    if (Array.isArray(b.options)) set.options = b.options.map(String).filter(Boolean);
    if (typeof b.showOnPdp === "boolean") set.showOnPdp = b.showOnPdp;
    const f = await FieldDef.findOneAndUpdate({ key: req.params.key }, set, { new: true });
    f ? res.json(f) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});
// Removing a field definition also strips its values from products.
r.delete("/fields/:key", async (req, res, n) => {
  try {
    await FieldDef.deleteOne({ key: req.params.key });
    await Product.updateMany({}, { $unset: { ["attrs." + req.params.key]: "" } });
    res.json({ ok: true });
  } catch (e) { n(e); }
});

// Bulk upsert (CSV/Excel/Google Sheet rows converted to JSON): POST { items:[{slug,name,...}] }
r.post("/products/import", async (req, res, n) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 500) : [];
    const have = new Map((await Product.find({ slug: { $in: items.map((i) => i.slug) } }).lean()).map((x) => [x.slug, x]));
    const ops = items.map((i) => ({ updateOne: { filter: { slug: i.slug }, update: { $set: withVariants(pick(i), have.get(i.slug) || null) }, upsert: true } }));
    const out = ops.length ? await Product.bulkWrite(ops) : { upsertedCount: 0, modifiedCount: 0 };
    res.json({ upserted: out.upsertedCount, modified: out.modifiedCount });
  } catch (e) { n(e); }
});

r.get("/orders", async (req, res, n) => {
  try {
    // Only real Oorvani orders: other apps sharing the same database may leave documents without an orderId.
    const f = { orderId: { $type: "string" }, ...(req.query.status ? { status: String(req.query.status) } : {}) };
    res.json({ orders: await Order.find(f).sort({ createdAt: -1 }).limit(200).lean() });
  } catch (e) { n(e); }
});
r.patch("/orders/:orderId", async (req, res, n) => {
  try {
    const ok = ["placed", "confirmed", "shipped", "delivered", "cancelled"];
    if (!ok.includes(req.body.status)) return res.status(400).json({ error: "Invalid status" });
    const o = await Order.findOneAndUpdate({ orderId: req.params.orderId }, { status: req.body.status }, { new: true });
    // Cancelling an order puts its pieces back on the shelf (once).
    if (o && req.body.status === "cancelled" && !o.stockReleased) { await releaseStock(o.items); o.stockReleased = true; await o.save(); }
    o ? res.json({ order: o }) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});

// ---- Blog ----
const slugOf = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const str = (v, max = 500) => String(v ?? "").trim().slice(0, max);
function postBody(b) {
  const out = {};
  if (b.title !== undefined) out.title = str(b.title, 200);
  if (b.slug !== undefined) out.slug = slugOf(b.slug);
  for (const k of ["excerpt", "image", "imageAlt", "author", "category"]) if (b[k] !== undefined) out[k] = str(b[k], k === "excerpt" ? 600 : 300);
  if (b.content !== undefined) out.content = sanitizeHtml(b.content);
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
  try { const p = await Post.findOne({ slug: req.params.slug }).lean(); p ? res.json(p) : res.status(404).json({ error: "Not found" }); } catch (e) { n(e); }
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
    const cur = await Post.findOne({ slug: req.params.slug });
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
    res.json(await SeoEntry.findOneAndUpdate({ path }, set, { new: true, upsert: true, setDefaultsOnInsert: true }));
  } catch (e) { n(e); }
});
r.delete("/seo", async (req, res, n) => { try { await SeoEntry.deleteOne({ path: String(req.query.path || "") }); res.json({ ok: true }); } catch (e) { n(e); } });
r.get("/settings", async (_q, res, n) => { try { res.json((await Setting.findOne({ key: "site" }).lean()) || {}); } catch (e) { n(e); } });
r.put("/settings", async (req, res, n) => {
  try {
    const b = req.body, set = {};
    if (b.siteName !== undefined) set.siteName = str(b.siteName, 80) || "Oorvani";
    if (b.defaultDescription !== undefined) set.defaultDescription = str(b.defaultDescription, 400);
    if (b.defaultOgImage !== undefined) set.defaultOgImage = str(b.defaultOgImage, 500);
    if (b.robotsDisallow !== undefined) set.robotsDisallow = (Array.isArray(b.robotsDisallow) ? b.robotsDisallow : String(b.robotsDisallow).split("\n")).map((x) => str(x, 200)).filter((x) => x.startsWith("/")).slice(0, 50);
    res.json(await Setting.findOneAndUpdate({ key: "site" }, set, { new: true, upsert: true, setDefaultsOnInsert: true }));
  } catch (e) { n(e); }
});

// ---- Legacy images stored in MongoDB by earlier versions (new photos are Cloudinary links only) ----
r.get("/media", async (_q, res, n) => { try { res.json({ items: (await Media.find().select("-data").sort({ createdAt: -1 }).limit(200).lean()).map((x) => ({ ...x, url: "/api/media/" + x._id })) }); } catch (e) { n(e); } });
r.delete("/media/:id", async (req, res, n) => { try { await Media.deleteOne({ _id: req.params.id }); res.json({ ok: true }); } catch (e) { n(e); } });

export default r;
