import { Router } from "express";
import { Product } from "../models/Product.js";

const r = Router();
const SORTS = { plh: { price: 1 }, phl: { price: -1 }, az: { name: 1 }, feat: { createdAt: 1, _id: 1 } };

// GET /api/products?cat=kurtas,sarees&q=silk&size=M,L&min=1000&max=5000&sale=1&sort=plh&page=1&limit=12
r.get("/", async (req, res, next) => {
  try {
    const list = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
    const f = { active: true, slug: { $type: "string", $ne: "" } };
    if (list(req.query.cat).length) f.category = { $in: list(req.query.cat) };
    if (list(req.query.size).length) f.sizes = { $in: list(req.query.size) };
    if (req.query.q) f.name = { $regex: String(req.query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    if (req.query.min || req.query.max) f.price = { ...(req.query.min && { $gte: Number(req.query.min) }), ...(req.query.max && { $lte: Number(req.query.max) }) };
    if (req.query.sale === "1") f.$expr = { $gt: ["$mrp", "$price"] };
    const limit = Math.min(Number(req.query.limit) || 12, 60), page = Math.max(Number(req.query.page) || 1, 1);
    const [items, total] = await Promise.all([
      Product.find(f).sort(SORTS[req.query.sort] || SORTS.feat).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(f),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
});

r.get("/:slug", async (req, res, next) => {
  try {
    const p = await Product.findOne({ slug: req.params.slug, active: true }).lean();
    if (!p) return res.status(404).json({ error: "Product not found." });
    res.json(p);
  } catch (e) { next(e); }
});

export default r;
