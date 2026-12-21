import { Router } from "express";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { FieldDef } from "../models/FieldDef.js";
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

const FIELDS = ["slug", "name", "category", "categoryLabel", "price", "mrp", "images", "colours", "sizes", "stock", "active", "description", "attrs"];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

r.get("/products", async (_q, res, n) => { try { res.json({ items: await Product.find().sort({ createdAt: 1 }).lean() }); } catch (e) { n(e); } });
r.post("/products", async (req, res, n) => { try { res.status(201).json(await Product.create(pick(req.body))); } catch (e) { n(e); } });
r.put("/products/:slug", async (req, res, n) => {
  try {
    const p = await Product.findOneAndUpdate({ slug: req.params.slug }, pick(req.body), { new: true, runValidators: true });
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
    const ops = items.map((i) => ({ updateOne: { filter: { slug: i.slug }, update: { $set: pick(i) }, upsert: true } }));
    const out = ops.length ? await Product.bulkWrite(ops) : { upsertedCount: 0, modifiedCount: 0 };
    res.json({ upserted: out.upsertedCount, modified: out.modifiedCount });
  } catch (e) { n(e); }
});

r.get("/orders", async (req, res, n) => {
  try {
    const f = req.query.status ? { status: String(req.query.status) } : {};
    res.json({ orders: await Order.find(f).sort({ createdAt: -1 }).limit(200).lean() });
  } catch (e) { n(e); }
});
r.patch("/orders/:orderId", async (req, res, n) => {
  try {
    const ok = ["placed", "confirmed", "shipped", "delivered", "cancelled"];
    if (!ok.includes(req.body.status)) return res.status(400).json({ error: "Invalid status" });
    const o = await Order.findOneAndUpdate({ orderId: req.params.orderId }, { status: req.body.status }, { new: true });
    o ? res.json({ order: o }) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});

export default r;
