import { Router } from "express";
import { Product } from "../models/Product.js";
import { Redirect } from "../models/Ops.js";
import { h, str } from "../lib/http.js";
import { priceFor } from "../lib/prices.js";

const r = Router();
const SORTS = { plh: { price: 1 }, phl: { price: -1 }, az: { name: 1 }, feat: { createdAt: 1, _id: 1 } };
// Never shown: hidden products, products without a photo, and leftovers of other apps in the same database.
const LIVE = { active: true, slug: { $type: "string", $ne: "" }, "images.0": { $exists: true } };
const clean = (p) => ({ ...p, sizePrices: (p.sizePrices || []).map((s) => ({ size: s.size, ...priceFor(p, s.size) })) }); // wrong size prices never reach the shop

// GET /api/products?cat=kurtas,sarees&q=silk&size=M,L&min=1000&max=5000&sale=1&sort=plh&page=1&limit=12
r.get("/", h(async (req, res) => {
  const list = (v) => str(v, 400).split(",").map((s) => s.trim()).filter(Boolean), rx = (s) => ({ $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
  const f = { ...LIVE }, and = [], q = req.query;
  if (list(q.cat).length) and.push({ $or: [{ category: { $in: list(q.cat) } }, { collections: { $in: list(q.cat) } }] });
  if (list(q.size).length) f.sizes = { $in: list(q.size) };
  for (const w of str(q.q, 60).split(/\s+/).filter(Boolean)) and.push({ $or: ["name", "categoryLabel", "colours.name", "tags"].map((k) => ({ [k]: rx(w) })) });
  if (Number(q.min) || Number(q.max)) f.price = { ...(Number(q.min) && { $gte: Number(q.min) }), ...(Number(q.max) && { $lte: Number(q.max) }) };
  if (q.sale === "1") and.push({ $or: [{ category: "sale" }, { collections: "sale" }] });
  if (and.length) f.$and = and;
  const limit = Math.min(Number(q.limit) || 12, 60), page = Math.max(Number(q.page) || 1, 1);
  const [items, total] = await Promise.all([Product.find(f).sort(SORTS[q.sort] || SORTS.feat).skip((page - 1) * limit).limit(limit).lean(), Product.countDocuments(f)]);
  res.json({ items: items.map(clean), total, page, pages: Math.ceil(total / limit) });
}));

// GET /api/products/live?ids=a,b -> current price and stock only, for the product page, the bag and checkout
r.get("/live", h(async (req, res) => {
  const ids = str(req.query.ids, 6000).split(",").filter(Boolean).slice(0, 60);
  const items = await Product.find({ ...LIVE, slug: { $in: ids } }).select("slug price mrp sizePrices stock variants sizes").lean();
  res.set("Cache-Control", "no-store").json({ items: items.map((p) => ({ id: p.slug, p: p.price, m: Math.max(p.mrp, p.price), sp: clean(p).sizePrices.map((s) => [s.size, s.price, s.mrp]), st: p.stock, v: (p.variants || []).map((v) => [v.color || "", v.size || "", v.stock || 0]) })) });
}));

r.get("/:slug", h(async (req, res) => {
  const slug = str(req.params.slug), p = await Product.findOne({ ...LIVE, slug }).lean();
  if (p) return res.json(clean(p));
  const to = await Redirect.findOne({ from: "/product/" + slug }).lean();
  res.status(404).json({ error: "Product not found.", ...(to ? { moved: to.to } : {}) });
}));

export default r;
