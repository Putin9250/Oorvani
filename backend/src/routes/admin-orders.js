import { Router } from "express";
import { Order, STATUSES } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { ContactMessage, Email, Review } from "../models/Ops.js";
import { h, httpError, num, str } from "../lib/http.js";
import { changeStatus, collectCod, refundOrder, tidyOrder, nextFor } from "../lib/orders.js";
import { issueInvoice } from "../lib/invoice.js";
import { getSettings } from "../lib/settings.js";

// Orders, customers and the dashboard numbers (mounted under /api/admin, after the sign-in check).
const r = Router();

const rx = (s) => ({ $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
const day = (v, end) => { const m = /^\d{4}-\d{2}-\d{2}$/.exec(String(v || "")); return m ? new Date(`${m[0]}T${end ? "23:59:59.999" : "00:00:00"}+05:30`) : null; };
// An order that counts: paid online, or cash on delivery. Failed and unfinished payments never do.
const REAL = { orderId: { $type: "string" }, payStatus: { $in: ["paid", "cod"] }, status: { $nin: ["cancelled", "payment_pending"] } };

function filter(q) {
  const f = { orderId: { $type: "string" } }; // other apps sharing the database may leave documents without an orderId
  const status = str(q.status, 30);
  if (status === "to_process") Object.assign(f, { status: { $in: ["placed", "confirmed"] }, payStatus: { $in: ["paid", "cod"] } });
  else if (status === "returns") f["returnRequest.status"] = { $in: ["requested", "approved", "received"] };
  else if (/^ret_/.test(status)) { const m = { ret_new: ["requested"], ret_approved: ["approved"], ret_received: ["received"], ret_done: ["closed", "rejected"] }[status]; f["returnRequest.status"] = m ? { $in: m } : { $exists: true }; } // the Returns section
  else if (status === "needs_refund") f.needsRefund = true;
  else if (STATUSES.includes(status)) f.status = status;
  if (["paid", "cod", "pending", "failed"].includes(q.pay)) f.payStatus = q.pay;
  const from = day(q.from), to = day(q.to, true);
  if (from || to) f.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  const s = str(q.q, 80);
  if (s) f.$or = ["orderId", "address.name", "address.phone", "address.email", "tracking.number", "razorpay.paymentId", "razorpay.orderId"].map((k) => ({ [k]: rx(s) }));
  return f;
}
r.get("/orders", h(async (req, res) => {
  const f = filter(req.query), limit = num(req.query.limit || 25, 1, 100), page = num(req.query.page, 1, 100000);
  const [orders, total] = await Promise.all([Order.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Order.countDocuments(f)]);
  res.json({ orders: orders.map((x) => { const o = tidyOrder(x); return { ...o, next: nextFor(o) }; }), total, page, pages: Math.max(1, Math.ceil(total / limit))});
}));
const cell = (v) => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; // a leading ' stops spreadsheets running a formula typed by a customer
r.get("/orders/export.csv", h(async (req, res) => {
  const list = await Order.find(filter(req.query)).sort({ createdAt: -1 }).limit(5000).lean();
  const rows = [["Order", "Date", "Status", "Payment", "Payment status", "Items", "Subtotal", "Discount", "Shipping", "COD fee", "Total", "Refunded", "Name", "Phone", "Email", "Address", "City", "State", "PIN", "Courier", "Tracking", "Invoice", "Paid at", "Paid by", "Razorpay payment ID", "Razorpay order ID"]];
  for (const o of list.map(tidyOrder)) { const a = o.address; rows.push([o.orderId, new Date(o.createdAt).toISOString(), o.status, o.payMethod, o.payStatus, o.items.map((i) => `${i.name} (${[i.color, i.size].filter(Boolean).join(", ")}) x${i.qty}`).join("; "), o.subtotal ?? o.total, o.discount || 0, o.shipping || 0, o.codFee || 0, o.total, o.refunded || 0, a.name, a.phone, a.email, [a.line1, a.line2].filter(Boolean).join(", "), a.city, a.state, a.pin, o.tracking?.courier, o.tracking?.number, o.invoice?.no, o.paidAt ? new Date(o.paidAt).toISOString() : "", [o.razorpay?.method, o.razorpay?.detail].filter(Boolean).join(" "), o.razorpay?.paymentId, o.razorpay?.orderId]); }
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="oorvani-orders.csv"' }).send("\ufeff" + rows.map((x) => x.map(cell).join(",")).join("\r\n"));
}));
const one = async (req) => { const o = await Order.findOne({ orderId: str(req.params.orderId, 40) }); if (!o) throw httpError(404, "Order not found."); return o; };
r.get("/orders/:orderId", h(async (req, res) => {
  const o = await one(req);
  res.json({ order: o, next: nextFor(o), emails: await Email.find({ orderId: o.orderId }).select("type status error tries updatedAt to").sort({ createdAt: 1 }).lean() });
}));
r.patch("/orders/:orderId", h(async (req, res) => {
  const b = req.body, o = await changeStatus(str(req.params.orderId, 40), str(b.status, 30), req.admin.email, { reason: str(b.reason, 300), courier: str(b.courier, 60), number: str(b.number, 60), url: str(b.url, 300), codCollected: b.codCollected === true, restock: b.restock });
  res.json({ order: o });
}));
r.post("/orders/:orderId/collected", h(async (req, res) => { res.json({ order: await collectCod(str(req.params.orderId, 40), req.admin.email) }); }));
r.post("/orders/:orderId/refund", h(async (req, res) => { res.json({ order: await refundOrder(str(req.params.orderId, 40), { amount: req.body.amount, note: str(req.body.note, 200), method: req.body.method }, req.admin.email) }); }));
r.post("/orders/:orderId/note", h(async (req, res) => {
  const text = str(req.body.text, 600), o = await one(req);
  if (!text) throw httpError(400, "Write a note first.");
  o.notes.push({ at: new Date(), by: req.admin.email, text }); await o.save(); res.json({ order: o });
}));
r.post("/orders/:orderId/invoice", h(async (req, res) => {
  const o = await one(req);
  if (!["shipped", "delivered"].includes(o.status)) throw httpError(409, "The invoice is issued when the order ships.");
  await issueInvoice(o); await o.save(); res.json({ order: o });
}));
/* How many return and exchange requests are at each step, for the Returns section and its count in the menu. */
r.get("/returns/counts", h(async (_q, res) => {
  const rows = await Order.aggregate([{ $match: { orderId: { $type: "string" }, "returnRequest.status": { $type: "string" } } }, { $group: { _id: "$returnRequest.status", n: { $sum: 1 } } }]);
  res.json(Object.fromEntries(rows.map((x) => [x._id, x.n])));
}));
const RET = { requested: ["approved", "rejected"], approved: ["received", "rejected"], received: ["closed"], rejected: [], closed: [] };
r.post("/orders/:orderId/return", h(async (req, res) => {
  let o = await one(req); const to = str(req.body.status, 20), cur = o.returnRequest;
  if (!cur || !(RET[cur.status] || []).includes(to)) throw httpError(409, "That step is not possible for this return.");
  // Receiving a return puts the pieces back in stock (untick for damaged goods). An exchange is sent as a new order.
  if (to === "received" && o.status === "delivered") o = await changeStatus(o.orderId, "returned", req.admin.email, { reason: cur.reason, restock: req.body.restock !== false });
  o.returnRequest = { ...cur, status: to, updatedAt: new Date(), ...(req.body.note ? { note: str(req.body.note, 300) } : {}) }; o.markModified("returnRequest");
  o.timeline.push({ at: new Date(), by: req.admin.email, text: `${cur.kind === "exchange" ? "Exchange" : "Return"} ${to}${req.body.note ? ": " + str(req.body.note, 300) : ""}` });
  await o.save(); res.json({ order: o });
}));

/* ---------- customers, built from orders ---------- */
r.get("/customers", h(async (req, res) => {
  const q = str(req.query.q, 80), page = num(req.query.page, 1, 100000), counted = { $and: [{ $eq: ["$payStatus", "paid"] }, { $not: [{ $in: ["$status", ["cancelled", "returned"]] }] }] };
  const rows = await Order.aggregate([
    { $match: { orderId: { $type: "string" } } }, { $sort: { createdAt: 1 } },
    // One person = one signed-in account; the phone number is only used for old orders without one.
    { $group: { _id: { $ifNull: ["$userId", { $concat: ["phone:", { $ifNull: ["$address.phone", "?"] }] }] }, name: { $last: "$address.name" }, phones: { $addToSet: "$address.phone" }, email: { $last: "$address.email" }, city: { $last: "$address.city" }, orders: { $sum: 1 }, spent: { $sum: { $cond: [counted, { $subtract: ["$total", { $ifNull: ["$refunded", 0] }] }, 0] } }, last: { $max: "$createdAt" } } },
    ...(q ? [{ $match: { $or: [{ name: rx(q) }, { phones: rx(q) }, { email: rx(q) }] } }] : []),
    { $sort: { last: -1 } }, { $facet: { items: [{ $skip: (page - 1) * 50 }, { $limit: 50 }], n: [{ $count: "n" }] } },
  ]);
  const total = rows[0].n[0]?.n || 0;
  res.json({ items: rows[0].items, total, pages: Math.max(1, Math.ceil(total / 50)) });
}));
r.get("/customers/orders", h(async (req, res) => {
  const id = str(req.query.id, 120), f = id.startsWith("phone:") ? { userId: null, "address.phone": id.slice(6) } : { userId: id };
  res.json({ orders: (await Order.find({ ...f, orderId: { $type: "string" } }).sort({ createdAt: -1 }).limit(100).lean()).map(tidyOrder) });
}));

/* ---------- dashboard ---------- */
r.get("/stats", h(async (req, res) => {
  const days = [7, 14, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30, from = new Date(Date.now() - (days - 1) * 86400_000);
  from.setTime(day(new Date(from.getTime() + 330 * 60000).toISOString().slice(0, 10)).getTime());
  const st = await getSettings(), limit = st.delivery.lowStockLimit, inRange = { createdAt: { $gte: from } }, sum = { $sum: "$total" };
  const group = async (match) => (await Order.aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: 1 }, t: sum } }]))[0] || { n: 0, t: 0 };
  const [gross, online, toCollect, collected, refunds, failed, open, daily, best, returns, needsRefund, products, messages, reviews] = await Promise.all([
    group({ ...REAL, ...inRange }), group({ ...REAL, ...inRange, payMethod: "online" }),
    group({ ...REAL, payMethod: "cod", payStatus: "cod", status: { $nin: ["cancelled", "returned", "payment_pending"] } }),
    group({ payMethod: "cod", payStatus: "paid", ...inRange }),
    Order.aggregate([{ $match: { refunded: { $gt: 0 }, ...inRange } }, { $group: { _id: null, n: { $sum: 1 }, t: { $sum: "$refunded" } } }]),
    Order.countDocuments({ orderId: { $type: "string" }, payStatus: "failed", ...inRange }),
    Order.countDocuments(filter({ status: "to_process" })),
    Order.aggregate([{ $match: { ...REAL, ...inRange } }, { $group: { _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "+05:30" } }, n: { $sum: 1 }, t: sum } }]),
    Order.aggregate([{ $match: { ...REAL, ...inRange } }, { $unwind: "$items" }, { $group: { _id: "$items.slug", name: { $last: "$items.name" }, qty: { $sum: "$items.qty" }, t: { $sum: { $multiply: ["$items.price", "$items.qty"] } } } }, { $sort: { qty: -1 } }, { $limit: 5 }]),
    Order.countDocuments(filter({ status: "returns" })), Order.countDocuments({ needsRefund: true }),
    Product.find({ slug: { $type: "string" } }).select("slug name active stock variants colours sizes images").lean(),
    ContactMessage.countDocuments({ status: "new" }), Review.countDocuments({ status: "pending" }),
  ]);
  const by = Object.fromEntries(daily.map((d) => [d._id, d])), series = [];
  for (let i = 0; i < days; i++) { const k = new Date(from.getTime() + i * 86400_000 + 330 * 60000).toISOString().slice(0, 10); series.push({ day: k, n: by[k]?.n || 0, t: by[k]?.t || 0 }); }
  const low = products.filter((p) => p.active).map((p) => { const v = p.variants?.length ? p.variants : [{ color: "", size: "", stock: p.stock }]; return { slug: p.slug, name: p.name, total: p.stock, out: v.filter((x) => x.stock < 1).length, low: v.filter((x) => x.stock > 0 && x.stock <= limit).length, of: v.length }; }).filter((x) => x.out || x.low || x.total <= limit).sort((a, b) => b.out / b.of - a.out / a.of);
  const m = (x) => ({ n: x.n, t: x.t });
  res.json({ days, lowLimit: limit, open, returns, needsRefund, messages, reviews, failed, gross: m(gross), online: m(online), toCollect: m(toCollect), collected: m(collected), refunds: m(refunds[0] || { n: 0, t: 0 }), average: gross.n ? Math.round(gross.t / gross.n) : 0, series, best, low, products: products.length, live: products.filter((p) => p.active).length, noStockPerSize: products.filter((p) => (p.sizes?.length || p.colours?.length) && !p.variants?.length).length });
}));

export default r;
