import { Router } from "express";
import { Post } from "../models/Post.js";
import { SeoEntry } from "../models/SeoEntry.js";
import { Media } from "../models/Media.js";
import { Setting } from "../models/Setting.js";

// Public, read-only content for the storefront (only published posts; scheduled posts appear when their date arrives).
const r = Router();
const live = () => ({ status: "published", publishedAt: { $lte: new Date() } });

r.get("/posts", async (_q, res, n) => {
  try { res.json({ items: await Post.find(live()).select("-content").sort({ publishedAt: -1 }).limit(100).lean() }); } catch (e) { n(e); }
});
r.get("/posts/:slug", async (req, res, n) => {
  try {
    const p = await Post.findOne({ slug: req.params.slug, ...live() }).lean();
    p ? res.json(p) : res.status(404).json({ error: "Not found" });
  } catch (e) { n(e); }
});
r.get("/seo", async (_q, res, n) => { try { res.json({ items: await SeoEntry.find().select("-_id -createdAt -updatedAt -__v").lean() }); } catch (e) { n(e); } });
r.get("/settings", async (_q, res, n) => {
  try {
    const s = (await Setting.findOne({ key: "site" }).select("-_id -key -createdAt -updatedAt -__v").lean()) || {};
    res.json(s);
  } catch (e) { n(e); }
});
r.get("/media/:id", async (req, res, n) => {
  try {
    const m = /^[a-f0-9]{24}$/i.test(req.params.id) ? await Media.findById(req.params.id).lean() : null;
    if (!m) return res.status(404).end();
    res.set({ "Content-Type": m.mime, "Cache-Control": "public, max-age=31536000, immutable", "Cross-Origin-Resource-Policy": "cross-origin" });
    res.send(m.data.buffer ? Buffer.from(m.data.buffer) : m.data);
  } catch (e) { n(e); }
});
export default r;
