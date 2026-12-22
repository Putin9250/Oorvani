import { Router } from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { Product } from "../models/Product.js";
import { FieldDef } from "../models/FieldDef.js";
import { Order } from "../models/Order.js";
import { Media } from "../models/Media.js";
import { SeoEntry } from "../models/SeoEntry.js";
import { Collection, ContactMessage, Coupon, ImportBackup, Redirect, Review, SearchMiss, StockMove, Subscriber } from "../models/Ops.js";
import { config, mailEnabled } from "../config.js";
import { adminLogin, clearSession, mainAccountProblem, requireAdmin, setSession } from "../lib/auth.js";
import { prepareProduct, recordStock, renameProduct } from "../lib/catalogue.js";
import { getSettings, saveHome, saveSettings, HOME_LIMIT } from "../lib/settings.js";
import { codeOf } from "../lib/coupons.js";
import { h, httpError, num, slugOf, str } from "../lib/http.js";
import adminOrders from "./admin-orders.js";
import adminContent from "./admin-content.js";
import { photoStore, signUpload } from "../lib/photos.js";

const r = Router();

/* ---------- sign-in ---------- */
// Five wrong tries in 15 minutes, counted per address and per email. Successful sign-ins are not counted.
// With ALLOW_WEAK_ADMIN=1 (testing) the limit is 100, so trying from several devices does not lock anyone out.
const tries = (keyGenerator) => rateLimit({ windowMs: 15 * 60_000, limit: config.allowWeakAdmin ? 100 : 5, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts. Please wait 15 minutes and try again." }, ...(keyGenerator ? { keyGenerator } : {}) });
r.post("/login", tries(), tries((req) => "email:" + str(req.body?.email, 120).toLowerCase()), h(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase(), problem = config.production && email === config.adminEmail && mainAccountProblem();
  if (problem) { console.error("[admin] sign-in is off for the main account: " + problem); throw httpError(403, "Admin sign-in is switched off until a stronger password is set on the server."); }
  const out = await adminLogin(email, req.body.password);
  if (!out) throw httpError(401, "Email or password is not correct.");
  setSession(res, out.token);
  res.json({ user: out.user });
}));
r.post("/logout", (_q, res) => { clearSession(res); res.json({ ok: true }); });

r.use(requireAdmin);
r.get("/me", (req, res) => res.json({ user: req.admin, mail: mailEnabled(), photos: photoStore(), photoBase: config.s3.publicUrl, webhook: !!config.razorpay.webhookSecret, testPayments: /^rzp_test_/.test(config.razorpay.keyId), weakMain: mainAccountProblem() || (config.allowWeakAdmin ? "ALLOW_WEAK_ADMIN is on, so a simple password is accepted. Remove it on Render before real customers arrive." : "") }));
r.get("/ping", (_q, res) => res.json({ ok: true }));

r.use(adminOrders);
r.use(adminContent);

/* ---------- products ---------- */
r.get("/products", h(async (_q, res) => res.json({ items: await Product.find({ slug: { $type: "string", $ne: "" } }).sort({ createdAt: 1 }).lean() })));
r.post("/products", h(async (req, res) => {
  const p = await Product.create(prepareProduct(req.body, null, { confirmed: req.body.confirmPrices === true }));
  await recordStock(null, p, req.admin.email, "new product");
  res.status(201).json(p);
}));
// POST /products/bulk { slugs, action: show|hide|category|percent|addCollection|removeCollection, value, label }
r.post("/products/bulk", h(async (req, res) => {
  const slugs = (Array.isArray(req.body.slugs) ? req.body.slugs : []).map((s) => str(s)).slice(0, 500), { action } = req.body, value = req.body.value;
  const items = await Product.find({ slug: { $in: slugs } }).lean(), skipped = []; let done = 0;
  for (const p of items) {
    let b = null;
    if (action === "hide") b = { active: false };
    else if (action === "show") b = { active: true };
    else if (action === "category") b = { category: value, categoryLabel: str(req.body.label, 60) || undefined };
    else if (action === "addCollection") b = { collections: [...(p.collections || []), slugOf(value)] };
    else if (action === "removeCollection") b = { collections: (p.collections || []).filter((c) => c !== slugOf(value)) };
    else if (action === "percent") {
      const k = 1 + num(value, -90, 200) / 100, f = (x) => Math.max(1, Math.round(x * k));
      b = { price: f(p.price), sizePrices: (p.sizePrices || []).map((s) => ({ ...s, price: f(s.price) })) };
      b.mrp = Math.max(p.mrp, b.price); b.sizePrices.forEach((s) => { if (s.mrp && s.mrp < s.price) s.mrp = s.price; });
    } else throw httpError(400, "Unknown action.");
    try { await Product.updateOne({ slug: p.slug }, { $set: prepareProduct(b, p, { confirmed: true }) }); done++; } catch (e) { skipped.push(`${p.name}: ${e.message}`); }
  }
  res.json({ done, skipped });
}));
/* Import: every row is checked first. Nothing is written unless all rows are fine, and the last import can be undone. */
const IMPORT_PART = 100;
r.post("/products/import", h(async (req, res) => {
  // Large sheets come in parts of up to 100 rows. Every part of one import adds to the same backup, so one Undo covers it all.
  const items = Array.isArray(req.body.items) ? req.body.items : [], part = str(req.body.importId, 40);
  if (!items.length) throw httpError(400, "There are no rows to import.");
  if (items.length > IMPORT_PART) throw httpError(400, `Send at most ${IMPORT_PART} rows at a time.`);
  const into = part ? await ImportBackup.findById(part).select("_id").lean().catch(() => null) : null;
  if (part && !into) throw httpError(409, "This import can no longer be continued. Check the products, then import the sheet again.");
  const slugs = items.map((i) => slugOf(i?.slug)), have = new Map((await Product.find({ slug: { $in: slugs } }).lean()).map((x) => [x.slug, x]));
  const errors = [], ready = [];
  items.forEach((i, k) => {
    const cur = have.get(slugs[k]) || null, row = { ...i };
    if (cur && row.attrs) row.attrs = { ...(cur.attrs || {}), ...row.attrs };
    try { ready.push([cur, slugs[k], prepareProduct(row, cur, { confirmed: req.body.confirmPrices === true })]); }
    catch (e) { errors.push({ slug: slugs[k] || `row ${k + 1}`, error: e.message, code: e.extra?.code || "" }); }
  });
  if (errors.length) throw httpError(400, "Nothing was imported. " + errors.slice(0, 5).map((e) => `${e.slug}: ${e.error}`).join(" "), { errors, code: errors.every((e) => e.code === "CONFIRM_PRICE") ? "CONFIRM_PRICE" : "ROWS" });
  const before = [...have.values()], created = ready.filter(([c]) => !c).map(([, s]) => s);
  let backup;
  if (into) backup = await ImportBackup.findByIdAndUpdate(into._id, { $push: { before: { $each: before }, created: { $each: created } } }, { returnDocument: "after", projection: { _id: 1 } });
  else {
    await ImportBackup.deleteMany({ _id: { $in: (await ImportBackup.find().sort({ createdAt: -1 }).skip(1).select("_id").lean()).map((x) => x._id) } }); // keep the last two only, to save space
    backup = await ImportBackup.create({ by: req.admin.email, before, created });
  }
  let upserted = 0, modified = 0;
  for (const [cur, slug, set] of ready) {
    const after = await Product.findOneAndUpdate({ slug }, { $set: set }, { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    cur ? modified++ : upserted++;
    await recordStock(cur, after, req.admin.email, "import");
  }
  res.json({ upserted, modified, undo: String(backup._id) });
}));
r.get("/products/import/last", h(async (_q, res) => { const b = await ImportBackup.findOne().sort({ createdAt: -1 }).lean(); res.json(b ? { id: String(b._id), at: b.createdAt, by: b.by, updated: b.before.length, added: b.created.length } : {}); }));
r.post("/products/import/undo", h(async (req, res) => {
  const b = await ImportBackup.findOne().sort({ createdAt: -1 }).lean();
  if (!b || String(b._id) !== str(req.body.id, 40)) throw httpError(409, "There is no import to undo.");
  for (const { _id, createdAt, updatedAt, __v, stock, variants, ...old } of b.before) {
    const cur = await Product.findOne({ slug: old.slug }).lean();
    await Product.updateOne({ slug: old.slug }, { $set: { ...old, stock, variants } });
    if (cur) await recordStock(cur, { slug: old.slug, stock, variants }, req.admin.email, "import undone");
  }
  await Product.updateMany({ slug: { $in: b.created } }, { active: false }); // new products are hidden, not deleted
  await ImportBackup.deleteOne({ _id: b._id });
  res.json({ restored: b.before.length, hidden: b.created.length });
}));
r.get("/products/:slug/history", h(async (req, res) => {
  const slug = str(req.params.slug);
  res.json({ stock: await StockMove.find({ slug }).sort({ createdAt: -1 }).limit(100).lean() });
}));
r.put("/products/:slug", h(async (req, res) => {
  const slug = str(req.params.slug), cur = await Product.findOne({ slug }).lean();
  if (!cur) throw httpError(404, "Not found");
  const set = prepareProduct({ ...req.body, slug: undefined }, cur, { confirmed: req.body.confirmPrices === true });
  // Someone may have ordered while the form was open. Stock is only written when it was really edited, and only if it has not moved since.
  const guard = req.body.stockSeen !== undefined && set.stock !== undefined ? { stock: Number(req.body.stockSeen) } : {};
  let p = await Product.findOneAndUpdate({ slug, ...guard }, { $set: set }, { returnDocument: "after", runValidators: true }).lean();
  if (!p) throw httpError(409, "The stock changed while you were editing (a new order or another person). Close this form, open the product again and repeat the change.");
  if (set.stock !== undefined || set.variants !== undefined) await recordStock(cur, p, req.admin.email, "correction");
  const next = slugOf(req.body.slug);
  if (next && next !== slug) { await renameProduct(slug, next); p = await Product.findOne({ slug: next }).lean(); }
  res.json(p);
}));
// Hides the product by default. ?hard=1 deletes it for good, which is refused when an order contains it.
r.delete("/products/:slug", h(async (req, res) => {
  const slug = str(req.params.slug);
  if (req.query.hard === "1") {
    if (await Order.exists({ "items.slug": slug })) throw httpError(409, "This product is part of past orders, so it can only be hidden.");
    await Product.deleteOne({ slug });
  } else { await Product.updateOne({ slug }, { active: false }); }
  res.json({ ok: true });
}));

/* ---------- photo upload: straight from the browser to Cloudinary or S3 ---------- */
r.post("/upload-signature", h(async (req, res) => res.json(signUpload(str(req.body.type, 40)))));

/* ---------- custom product fields ---------- */
const TYPES = ["text", "textarea", "number", "select", "boolean"];
const STANDARD = [["fabric", "Fabric", "text"], ["care", "Care", "textarea"], ["fit", "Fit", "text"], ["length", "Length", "text"], ["sleeve", "Sleeve", "text"], ["occasion", "Occasion", "text"], ["whats_included", "What is included", "text"], ["model", "Model height and size worn", "text"], ["origin", "Country of origin", "text"]];
r.get("/fields", h(async (_q, res) => res.json({ items: await FieldDef.find().sort({ order: 1, createdAt: 1 }).lean() })));
const opts = (v) => (Array.isArray(v) ? v : []).map((x) => str(x, 60)).filter(Boolean).slice(0, 60);
r.post("/fields/standard", h(async (_q, res) => {
  let added = 0;
  for (const [i, [key, label, type]] of STANDARD.entries()) { const u = await FieldDef.updateOne({ key }, { $setOnInsert: { label, type, options: [], showOnPdp: true, order: i } }, { upsert: true }); added += u.upsertedCount; }
  res.json({ added });
}));
r.put("/fields/order", h(async (req, res) => { for (const [i, k] of opts(req.body.keys).entries()) await FieldDef.updateOne({ key: k }, { order: i }); res.json({ ok: true }); }));
r.post("/fields", h(async (req, res) => {
  const b = req.body, label = str(b.label, 60), key = str(b.key || b.label, 60).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (!key || !label) throw httpError(400, "Field name is required.");
  if (!TYPES.includes(b.type)) throw httpError(400, "Unknown field type.");
  res.status(201).json(await FieldDef.create({ key, label, type: b.type, options: opts(b.options), showOnPdp: b.showOnPdp !== false, order: Number(b.order) || (await FieldDef.countDocuments()) }));
}));
r.put("/fields/:key", h(async (req, res) => {
  const b = req.body, set = {};
  if (b.label) set.label = str(b.label, 60);
  if (TYPES.includes(b.type)) set.type = b.type;
  if (Array.isArray(b.options)) set.options = opts(b.options);
  if (typeof b.showOnPdp === "boolean") set.showOnPdp = b.showOnPdp;
  const f = await FieldDef.findOneAndUpdate({ key: str(req.params.key) }, set, { returnDocument: "after" });
  if (!f) throw httpError(404, "Not found");
  res.json(f);
}));
// Removing a field definition also strips its values from products.
r.delete("/fields/:key", h(async (req, res) => {
  const key = str(req.params.key, 60);
  if (!/^[a-z0-9_]+$/i.test(key)) throw httpError(400, "Unknown field.");
  await FieldDef.deleteOne({ key });
  await Product.updateMany({}, { $unset: { ["attrs." + key]: "" } });
  res.json({ ok: true });
}));

/* ---------- collections ---------- */
r.get("/collections", h(async (_q, res) => res.json({ items: await Collection.find().sort({ order: 1, name: 1 }).lean() })));
r.put("/collections/:slug", h(async (req, res) => {
  const slug = slugOf(req.params.slug), b = req.body, name = str(b.name, 60);
  if (!slug || !name) throw httpError(400, "Enter a name.");
  const c = await Collection.findOneAndUpdate({ slug }, { name, image: str(b.image, 500), intro: str(b.intro, 1200), seoTitle: str(b.seoTitle, 120), seoDescription: str(b.seoDescription, 300), order: num(b.order, 0, 9999), hidden: !!b.hidden }, { returnDocument: "after", upsert: true });
  await Product.updateMany({ category: slug }, { categoryLabel: name });
  res.json(c);
}));
r.delete("/collections/:slug", h(async (req, res) => {
  const slug = slugOf(req.params.slug), n = await Product.countDocuments({ category: slug });
  if (n) throw httpError(409, `${n} product(s) still use this collection as their main category. Move them first.`);
  await Collection.deleteOne({ slug }); await Product.updateMany({ collections: slug }, { $pull: { collections: slug } });
  res.json({ ok: true });
}));
r.get("/redirects", h(async (_q, res) => res.json({ items: await Redirect.find().sort({ createdAt: -1 }).limit(500).lean() })));

/* ---------- coupons ---------- */
const dateOf = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d : null; };
r.get("/coupons", h(async (_q, res) => res.json({ items: await Coupon.find().sort({ createdAt: -1 }).lean() })));
r.put("/coupons/:code", h(async (req, res) => {
  const code = codeOf(req.params.code), b = req.body, type = b.type === "flat" ? "flat" : "percent", value = num(b.value, 0, type === "percent" ? 90 : 1e5);
  if (code.length < 3) throw httpError(400, "Use a code of at least 3 letters or numbers.");
  if (value < 1) throw httpError(400, type === "percent" ? "Enter a discount from 1 to 90 percent." : "Enter the amount to take off.");
  res.json(await Coupon.findOneAndUpdate({ code }, { type, value, minTotal: num(b.minTotal), maxDiscount: num(b.maxDiscount), startsAt: dateOf(b.startsAt), endsAt: dateOf(b.endsAt), usageLimit: num(b.usageLimit), perCustomer: num(b.perCustomer), active: b.active !== false }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }));
}));
r.delete("/coupons/:code", h(async (req, res) => { await Coupon.deleteOne({ code: codeOf(req.params.code) }); res.json({ ok: true }); }));

/* ---------- reviews, messages, subscribers ---------- */
r.get("/reviews", h(async (_q, res) => res.json({ items: await Review.find().sort({ createdAt: -1 }).limit(300).lean() })));
r.patch("/reviews/:id", h(async (req, res) => {
  if (!["approved", "rejected", "pending"].includes(req.body.status)) throw httpError(400, "Unknown status.");
  const x = await Review.findOneAndUpdate({ _id: str(req.params.id, 30) }, { status: req.body.status }, { returnDocument: "after" });
  if (!x) throw httpError(404, "Not found"); res.json(x);
}));
r.get("/messages", h(async (_q, res) => res.json({ items: await ContactMessage.find().sort({ createdAt: -1 }).limit(300).lean() })));
r.patch("/messages/:id", h(async (req, res) => {
  if (!["new", "replied", "closed"].includes(req.body.status)) throw httpError(400, "Unknown status.");
  const x = await ContactMessage.findOneAndUpdate({ _id: str(req.params.id, 30) }, { status: req.body.status }, { returnDocument: "after" });
  if (!x) throw httpError(404, "Not found"); res.json(x);
}));
r.get("/subscribers", h(async (_q, res) => res.json({ items: await Subscriber.find().sort({ createdAt: -1 }).limit(5000).lean() })));
r.get("/search-misses", h(async (_q, res) => res.json({ items: await SearchMiss.find().sort({ count: -1 }).limit(50).lean() })));

/* ---------- site-wide search texts (Admin > SEO & metadata); store details live in store.config.js ---------- */
r.get("/settings", h(async (_q, res) => res.json(await getSettings())));
r.put("/home", h(async (req, res) => res.json({ home: await saveHome(req.body), limit: HOME_LIMIT })));
r.get("/home", h(async (_q, res) => res.json({ home: (await getSettings()).home, limit: HOME_LIMIT })));
r.put("/settings", h(async (req, res) => res.json(await saveSettings(req.body))));

/* ---------- database space ---------- */
r.get("/usage", h(async (_q, res) => {
  const s = await mongoose.connection.db.stats(), mb = (n) => Math.round((n / 1048576) * 10) / 10;
  const [emails, media, seo] = await Promise.all([mongoose.connection.db.collection("oorvani_emails").estimatedDocumentCount(), Media.estimatedDocumentCount(), SeoEntry.estimatedDocumentCount()]);
  // Atlas counts data plus indexes against the plan.
  res.json({ usedMb: mb((s.dataSize || 0) + (s.indexSize || 0)), budgetMb: config.dbBudgetMb, documents: s.objects, emails, media, seo });
}));

export default r;
