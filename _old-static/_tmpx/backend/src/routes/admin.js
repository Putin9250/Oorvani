import { Router } from "express";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { requireAdmin } from "../lib/auth.js";

// Everything here needs the x-admin-key header. The admin panel UI (next phase) calls these endpoints.
const r = Router();
r.use(requireAdmin);

const FIELDS = ["slug", "name", "category", "categoryLabel", "price", "mrp", "images", "colours", "sizes", "stock", "active"];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

r.get("/products", async (_q, res, n) => { try { res.json({ items: await Product.find().sort({ createdAt: 1 }).lean() }); } catch (e) { n(e); } });
r.post("/products", async (req, res, n) => { try { res.status(201).json(await Product.create(pick(req.body))); } catch (e) { n(e); } });
r.put("/products/:slug", async (req, res, n) => {
  try {
    const p = await Product.findOneAndUpdate({ slug: req.params.slug }, pick(req.body), { new: true, runValidators: true });
    p ? res.json(p) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});
r.delete("/products/:slug", async (req, res, n) => { try { await Product.updateOne({ slug: req.params.slug }, { active: false }); res.json({ ok: true }); } catch (e) { n(e); } }); // soft delete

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
