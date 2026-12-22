import { Router } from "express";
import rateLimit from "express-rate-limit";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { ContactMessage, Customer, Review, SearchMiss, StockAlert, Subscriber } from "../models/Ops.js";
import { requireUser } from "../lib/auth.js";
import { cleanAddress } from "../lib/pricing.js";
import { h, httpError, escHtml, isEmail, slugOf, str } from "../lib/http.js";
import { plainMail, readUnsubscribe, storeMail, unsubscribeUrl } from "../lib/mail.js";
import { mailEnabled } from "../config.js";
import { getSettings } from "../lib/settings.js";
import { stateName, stateOfPin } from "../lib/states.js";

// Forms and the signed-in customer's own data (mounted under /api).
const r = Router();
const forms = rateLimit({ windowMs: 10 * 60_000, limit: 8, standardHeaders: true, legacyHeaders: false, message: { error: "Too many messages. Please wait a few minutes and try again." } });
const isBot = (b) => !!str(b.website); // a hidden field that people never see but bots fill in

r.post("/contact", forms, h(async (req, res) => {
  const b = req.body, m = { name: str(b.name, 80), email: str(b.email, 120).toLowerCase(), orderNumber: str(b.orderNumber, 40), message: str(b.message, 3000) };
  if (isBot(b)) return res.status(201).json({ ok: true });
  if (!m.name) throw httpError(400, "Enter your name.");
  if (!isEmail(m.email)) throw httpError(400, "Enter a valid email address.");
  if (m.message.length < 5) throw httpError(400, "Write a short message.");
  await ContactMessage.create(m);
  storeMail("New message from " + m.name, `<p><b>${escHtml(m.name)}</b>, ${escHtml(m.email)}${m.orderNumber ? ", order " + escHtml(m.orderNumber) : ""}</p><p style="white-space:pre-wrap">${escHtml(m.message)}</p>`, "store_message", "", m.email);
  plainMail(m.email, "We have your message", `<p>Hello ${escHtml(m.name)}, thank you for writing to us. We have your message and will reply to this address.</p>`, "contact_ack");
  res.status(201).json({ ok: true });
}));

r.post("/subscribers", forms, h(async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (isBot(req.body)) return res.status(201).json({ ok: true });
  if (!isEmail(email)) throw httpError(400, "Enter a valid email address.");
  const cur = await Subscriber.findOne({ email });
  if (cur && !cur.unsubscribedAt) return res.json({ ok: true, already: true });
  await Subscriber.updateOne({ email }, { consentAt: new Date(), unsubscribedAt: null, source: str(req.body.source, 60) || "website" }, { upsert: true });
  plainMail(email, "You are on the list", `<p>Thank you for joining. We will write when there is something new.</p><p style="font-size:13px">Changed your mind? <a href="${escHtml(unsubscribeUrl(email))}">Unsubscribe</a>.</p>`, "newsletter");
  res.status(201).json({ ok: true });
}));
const page = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title}</title><body style="background:#F4EFE6;color:#514536;font-family:Segoe UI,Arial,sans-serif;display:grid;place-items:center;min-height:90vh"><div style="max-width:420px;padding:24px;text-align:center"><h1 style="color:#171124;font-size:22px">${title}</h1>${body}</div></body></html>`;
// Opening the link only shows a button: mail scanners open links by themselves and must not unsubscribe people.
r.get("/subscribers/unsubscribe", (req, res) => {
  const email = readUnsubscribe(req.query);
  res.status(email ? 200 : 400).type("html").send(email ? page("Unsubscribe?", `<p>${escHtml(email)} will stop receiving our emails.</p><form method="post"><button style="background:#A9360A;color:#fff;border:0;border-radius:99px;padding:12px 24px;font-weight:700;cursor:pointer">Unsubscribe</button></form>`) : page("This link is not valid", "<p>Please use the link from our latest email.</p>"));
});
r.post("/subscribers/unsubscribe", h(async (req, res) => {
  const email = readUnsubscribe(req.query);
  if (!email) return res.status(400).type("html").send(page("This link is not valid", ""));
  await Subscriber.updateOne({ email }, { unsubscribedAt: new Date() });
  res.type("html").send(page("You are unsubscribed", "<p>You will not receive our newsletter any more.</p>"));
}));

r.post("/stock-alerts", forms, h(async (req, res) => {
  const b = req.body, slug = slugOf(b.slug), email = str(b.email, 120).toLowerCase();
  if (!mailEnabled()) throw httpError(400, "Stock alerts are not available right now.");
  if (!isEmail(email)) throw httpError(400, "Enter a valid email address.");
  if (!(await Product.exists({ slug, active: true }))) throw httpError(404, "Product not found.");
  await StockAlert.updateOne({ slug, email, color: str(b.color, 40), size: str(b.size, 20) }, {}, { upsert: true });
  res.status(201).json({ ok: true });
}));
r.post("/search-miss", rateLimit({ windowMs: 60_000, limit: 20 }), h(async (req, res) => {
  const term = str(req.body.term, 40).toLowerCase().replace(/[^\p{L}\p{N} -]/gu, "").replace(/\s+/g, " ").trim();
  if (term.length > 2 && !/\d{6,}/.test(term)) await SearchMiss.updateOne({ term }, { $inc: { count: 1 } }, { upsert: true });
  res.json({ ok: true });
}));

/* ---------- PIN code -> city and state ---------- */
const pins = new Map();
r.get("/pincode/:pin", rateLimit({ windowMs: 60_000, limit: 30 }), h(async (req, res) => {
  const pin = str(req.params.pin, 6);
  if (!/^[1-9]\d{5}$/.test(pin)) throw httpError(400, "Enter a valid 6-digit PIN code.");
  if (!pins.has(pin)) {
    let out = { city: "", state: stateOfPin(pin) }, sure = false;
    try {
      const j = await (await fetch("https://api.postalpincode.in/pincode/" + pin, { signal: AbortSignal.timeout(4000) })).json(), po = j?.[0]?.PostOffice?.[0];
      if (po) { out = { city: str(po.District, 80), state: stateName(po.State) || out.state }; sure = true; }
    } catch { /* the service is optional: the state is still known from the first digits */ }
    if (out.state === "Delhi" && (!out.city || /delhi/i.test(out.city))) out.city = "Delhi";
    if (!sure) return res.json(out);
    if (pins.size > 2000) pins.clear();
    pins.set(pin, out);
  }
  res.set("Cache-Control", "public, max-age=604800").json(pins.get(pin));
}));

/* ---------- reviews (only from people who received the product) ---------- */
r.get("/reviews/:slug", h(async (req, res) => {
  const items = (await getSettings()).features.reviews ? await Review.find({ slug: slugOf(req.params.slug), status: "approved" }).sort({ createdAt: -1 }).limit(50).select("name rating title text createdAt -_id").lean() : [];
  res.json({ items, count: items.length, average: items.length ? Math.round((items.reduce((s, x) => s + x.rating, 0) / items.length) * 10) / 10 : 0 });
}));
r.post("/reviews", forms, requireUser, h(async (req, res) => {
  const b = req.body, slug = slugOf(b.slug), rating = Math.round(Number(b.rating)), text = str(b.text, 1500);
  if (!(rating >= 1 && rating <= 5)) throw httpError(400, "Choose 1 to 5 stars.");
  if (text.length < 10) throw httpError(400, "Write a few words about the product.");
  const o = await Order.findOne({ userId: req.userId, status: "delivered", "items.slug": slug }).sort({ createdAt: -1 }).lean();
  if (!o) throw httpError(403, "Only customers who received this product can review it.");
  if (await Review.exists({ userId: req.userId, slug })) throw httpError(409, "You have already reviewed this product.");
  await Review.create({ slug, userId: req.userId, orderId: o.orderId, name: str(o.address.name, 80).split(" ")[0], rating, title: str(b.title, 100), text });
  res.status(201).json({ ok: true });
}));

/* ---------- the signed-in customer: addresses, bag and wishlist on every device ---------- */
r.use("/me", requireUser);
const cleanCart = (a) => (Array.isArray(a) ? a : []).slice(0, 30).map((x) => ({ id: str(x?.id, 200), color: str(x?.color, 40), size: str(x?.size, 20), qty: Math.min(10, Math.max(1, Math.round(Number(x?.qty) || 1))) })).filter((x) => x.id);
const cleanWish = (a) => [...new Set((Array.isArray(a) ? a : []).map((x) => str(x, 200)).filter(Boolean))].slice(0, 100);
r.get("/me", h(async (req, res) => { const c = await Customer.findOne({ userId: req.userId }).lean(); res.json({ addresses: c?.addresses || [], cart: c?.cart || [], wish: c?.wish || [] }); }));
r.put("/me", h(async (req, res) => {
  const set = {};
  if (req.body.cart !== undefined) set.cart = cleanCart(req.body.cart);
  if (req.body.wish !== undefined) set.wish = cleanWish(req.body.wish);
  await Customer.updateOne({ userId: req.userId }, set, { upsert: true });
  res.json({ ok: true });
}));
const keyOf = (a) => [a.name, a.phone, a.line1, a.pin].join("|").toLowerCase();
r.post("/me/addresses", h(async (req, res) => {
  const a = cleanAddress(req.body), c = await Customer.findOne({ userId: req.userId }).lean();
  const addresses = [a, ...(c?.addresses || []).filter((x) => keyOf(x) !== keyOf(a))].slice(0, 5);
  await Customer.updateOne({ userId: req.userId }, { addresses }, { upsert: true });
  res.json({ addresses });
}));
r.delete("/me/addresses/:i", h(async (req, res) => {
  const c = await Customer.findOne({ userId: req.userId }).lean(), addresses = (c?.addresses || []).filter((_, i) => i !== Number(req.params.i));
  await Customer.updateOne({ userId: req.userId }, { addresses }, { upsert: true });
  res.json({ addresses });
}));
export default r;
