import { createHash, randomInt, randomUUID } from "node:crypto";
import { Order, STATUSES } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { StockMove, StockAlert } from "../models/Ops.js";
import { httpError } from "./http.js";
import { config } from "../config.js";
import { createRazorpayOrder, findCapturedPayment, getPayment, payWay, refundPayment } from "./razorpay.js";
import { giveBackCoupon } from "./coupons.js";
import { issueInvoice, nextNumber } from "./invoice.js";
import { orderMail, newOrderMail, plainMail } from "./mail.js";
import { escHtml } from "./http.js";

export const PENDING_MINUTES = 30;
const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O or 1/I, easy to read out on the phone
/** OV + date + 6 random characters. It cannot be guessed, and the unique index catches the rare repeat. */
export const newOrderId = () => "OV" + new Date(Date.now() + 330 * 60000).toISOString().slice(2, 10).replace(/-/g, "") + Array.from({ length: 6 }, () => ALPHA[randomInt(ALPHA.length)]).join("");
export const fingerprintOf = (userId, items, coupon, total) => createHash("sha256").update(JSON.stringify([userId, items.map((i) => [i.slug, i.color, i.size, i.qty, i.price]).sort(), coupon || "", total])).digest("hex").slice(0, 32);
const event = (by, text) => ({ at: new Date(), by, text });

/* ---------- stock ---------- */
const moves = (rows) => StockMove.insertMany(rows).catch((e) => console.error("stock history", e.message));

/** Takes pieces atomically (per colour + size when the product tracks them). If any line is short, everything is put back. */
export async function reserveStock(items, ref = "") {
  const done = [];
  for (const i of items) {
    const ok = await Product.findOneAndUpdate({ slug: i.slug, variants: { $elemMatch: { color: i.color || "", size: i.size || "", stock: { $gte: i.qty } } } }, { $inc: { "variants.$.stock": -i.qty, stock: -i.qty } })
      || await Product.findOneAndUpdate({ slug: i.slug, "variants.0": { $exists: false }, stock: { $gte: i.qty } }, { $inc: { stock: -i.qty } });
    if (!ok) {
      for (const d of done) await putBack(d);
      const p = await Product.findOne({ slug: i.slug }).select("stock variants").lean(), left = p?.variants?.length ? p.variants.find((v) => v.color === (i.color || "") && v.size === (i.size || ""))?.stock || 0 : p?.stock || 0;
      const what = `${i.name}${i.color || i.size ? " (" + [i.color, i.size].filter(Boolean).join(", ") + ")" : ""}`;
      throw httpError(409, left > 0 ? `Only ${left} left of ${what}. Please lower the quantity.` : `Sorry, ${what} is out of stock.`, { code: "OUT_OF_STOCK" });
    }
    done.push(i);
  }
  await moves(items.map((i) => ({ slug: i.slug, color: i.color, size: i.size, change: -i.qty, reason: "order", ref })));
}
async function putBack(i) {
  const r = await Product.updateOne({ slug: i.slug, variants: { $elemMatch: { color: i.color || "", size: i.size || "" } } }, { $inc: { "variants.$.stock": i.qty, stock: i.qty } });
  if (!r.matchedCount) await Product.updateOne({ slug: i.slug, "variants.0": { $exists: false } }, { $inc: { stock: i.qty } });
}
export async function releaseStock(items, reason = "cancelled", ref = "") {
  for (const i of items) await putBack(i);
  await moves(items.map((i) => ({ slug: i.slug, color: i.color, size: i.size, change: i.qty, reason, ref })));
  notifyBackInStock([...new Set(items.map((i) => i.slug))]);
}
/** Puts an order's pieces and coupon back exactly once, however many times it is called. */
async function releaseOnce(order, reason) {
  const first = await Order.findOneAndUpdate({ _id: order._id, stockReleased: { $ne: true } }, { stockReleased: true });
  if (!first) return false;
  order.stockReleased = true;
  await releaseStock(order.items, reason, order.orderId);
  await giveBackCoupon(order.coupon);
  return true;
}
/** Emails the people waiting for a size that is available again. */
export async function notifyBackInStock(slugs) {
  try {
    for (const slug of slugs) {
      const waiting = await StockAlert.find({ slug }).limit(200).lean();
      if (!waiting.length) continue;
      const p = await Product.findOne({ slug, active: true }).lean();
      if (!p) continue;
      for (const w of waiting) {
        const n = p.variants?.length ? p.variants.filter((v) => (!w.color || v.color === w.color) && (!w.size || v.size === w.size)).reduce((s, v) => s + v.stock, 0) : p.stock;
        if (n < 1 || !(await StockAlert.findOneAndDelete({ _id: w._id }))) continue;
        await plainMail(w.email, `${p.name} is back in stock`, `<p>${escHtml(p.name)}${w.color || w.size ? " (" + escHtml([w.color, w.size].filter(Boolean).join(", ")) + ")" : ""} is available again. Pieces are not held, so order soon if you still want it.</p><p><a href="${escHtml(config.webUrl)}/product/${escHtml(slug)}">View the product</a></p>`, "back_in_stock");
      }
    }
  } catch (e) { console.error("back in stock", e.message); }
}

/* ---------- creating and paying ---------- */
const rzView = (o) => ({ keyId: config.razorpay.keyId, orderId: o.razorpay.orderId, amount: Math.round(o.total * 100), currency: "INR" });
/** Fills what orders from earlier versions may not have, so no page has to guess. */
export function tidyOrder(o) {
  const items = (Array.isArray(o.items) ? o.items : []).map((i) => ({ ...i, name: i.name || "Product", qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
  return { ...o, items, status: STATUSES.includes(o.status) ? o.status : "placed", payMethod: o.payMethod || "online", address: o.address || {}, timeline: o.timeline || [], total: Number(o.total) || items.reduce((s, i) => s + i.price * i.qty, 0), paidAt: o.paidAt || (o.payStatus === "paid" ? (o.timeline || []).find((t) => /^(Payment received|Cash collected)/.test(t.text || ""))?.at : undefined) };
}
export const customerView = (o) => {
  const { notes, idempotencyKey, fingerprint, needsRefund, __v, _id, razorpay, ...x } = tidyOrder(o.toObject ? o.toObject() : o);
  if (x.refunds) x.refunds = x.refunds.map(({ amount, at, status, method, refundId }) => ({ amount, at, status, ref: method === "razorpay" && /^rfnd_/.test(refundId || "") ? refundId : "" }));
  if (razorpay?.paymentId) x.payment = { id: razorpay.paymentId, method: razorpay.method || "", detail: razorpay.detail || "" }; // the customer's own payment, to quote to us or their bank
  if (x.timeline) x.timeline = x.timeline.map(({ at, text }) => ({ at, text }));
  return x;
};

/** A retry of the same bag reuses the unpaid order, so closing the payment window never creates a second one. */
export async function reuseOrder({ userId, key, fingerprint, pay, address }) {
  if (key) {
    const again = await Order.findOne({ userId, idempotencyKey: key });
    if (again && again.status !== "cancelled" && again.fingerprint === fingerprint && again.payMethod === pay) {
      if (again.status !== "payment_pending") return { order: again };
    }
  }
  if (pay !== "online") return null;
  const fresh = new Date(Date.now() - (PENDING_MINUTES - 5) * 60000);
  const o = await Order.findOneAndUpdate({ userId, fingerprint, status: "payment_pending", payStatus: "pending", "razorpay.orderId": { $type: "string" }, createdAt: { $gt: fresh } }, { address }, { returnDocument: "after", sort: { createdAt: -1 } });
  return o ? { order: o, razorpay: rzView(o) } : null;
}
/** Lets go of the customer's other unpaid orders, so their own abandoned attempt does not block the last piece. */
export async function dropOtherPending(userId) {
  for (const o of await Order.find({ userId, status: "payment_pending" })) {
    if (o.razorpay?.orderId && config.razorpay.keySecret) {
      try { const p = await findCapturedPayment(o.razorpay.orderId); if (p) { await markPaid(o.razorpay.orderId, p.id); continue; } } // paid already: never throw that order away
      catch (e) { console.error("payment check", o.orderId, e.message); continue; }
    }
    await expirePending(o, "Replaced by a new order");
  }
}

export async function placeOrder(doc) {
  try { await reserveStock(doc.items, "checkout"); } catch (e) { await giveBackCoupon(doc.coupon); throw e; }
  let order;
  try {
    const cod = doc.payMethod === "cod";
    for (let t = 0; !order; t++) {
      try {
        order = await Order.create({ ...doc, orderId: newOrderId(), payStatus: cod ? "cod" : "pending", status: cod ? "placed" : "payment_pending", timeline: [event("customer", cod ? "Order placed, cash on delivery" : "Order started, waiting for payment")] });
      } catch (e) { if (e.code !== 11000 || t > 3 || !e.keyPattern?.orderId) throw e; }
    }
    if (cod) { orderMail("placed", order); newOrderMail(order); return { order }; }
    const rz = await createRazorpayOrder({ amountRupees: order.total, receipt: order.orderId, notes: { orderId: order.orderId } });
    order.razorpay = { orderId: rz.id };
    await order.save();
    return { order, razorpay: rzView(order) };
  } catch (e) {
    if (order) {
      await releaseOnce(order, "payment could not start");
      await Order.updateOne({ _id: order._id }, { payStatus: "failed", status: "cancelled", $push: { timeline: event("system", "Payment could not be started") } });
    } else { await releaseStock(doc.items, "order failed"); await giveBackCoupon(doc.coupon); }
    if (e.code === 11000) throw httpError(409, "This order was already sent. Check your account before trying again.");
    if (e.gateway) { console.error("razorpay", e.gateway, e.message); throw httpError(502, "The payment service is not answering. Please try again, or choose Cash on Delivery."); }
    throw e;
  }
}

/** Saves how the customer paid (UPI, card, ...) for the admin and the customer. Best effort: the order is paid either way. */
async function notePayment(rzOrderId, paymentId) {
  if (!paymentId || !config.razorpay.keySecret) return;
  try { const w = payWay(await getPayment(paymentId)); if (w.method) await Order.updateOne({ "razorpay.orderId": rzOrderId, "razorpay.paymentId": paymentId }, { "razorpay.method": w.method, "razorpay.detail": w.detail }); }
  catch (e) { console.error("payment details", paymentId, e.message); }
}

/** Records a successful payment. Safe to call many times (browser, webhook and the regular check can all report it). */
export async function markPaid(rzOrderId, paymentId, by = "Razorpay") {
  const paid = await Order.findOneAndUpdate({ "razorpay.orderId": rzOrderId, status: "payment_pending" }, { payStatus: "paid", status: "confirmed", "razorpay.paymentId": paymentId, paidAt: new Date(), $push: { timeline: event(by, "Payment received") } }, { returnDocument: "after" });
  if (paid) { notePayment(rzOrderId, paymentId); orderMail("placed", paid); newOrderMail(paid); return paid; }
  const o = await Order.findOne({ "razorpay.orderId": rzOrderId });
  if (!o || o.payStatus === "paid") return o;
  // The money arrived after the order had been given up. Take the pieces again if they are still there.
  const late = await Order.findOneAndUpdate({ _id: o._id, payStatus: { $ne: "paid" } }, { payStatus: "paid", "razorpay.paymentId": paymentId, paidAt: new Date() }, { returnDocument: "after" });
  if (!late) return Order.findById(o._id);
  notePayment(rzOrderId, paymentId);
  try {
    if (late.stockReleased) await reserveStock(late.items, late.orderId);
    late.set({ status: "confirmed", stockReleased: false, cancelReason: "" });
    late.timeline.push(event(by, "Payment received late, order restored"));
    await late.save(); orderMail("placed", late); newOrderMail(late);
  } catch {
    late.needsRefund = true;
    late.timeline.push(event(by, "Payment received after the pieces were sold. Refund needed"));
    await late.save();
  }
  return late;
}
async function expirePending(o, why) {
  const mine = await Order.findOneAndUpdate({ _id: o._id, status: "payment_pending" }, { status: "cancelled", payStatus: "failed", cancelReason: why, $push: { timeline: event("system", why) } }, { returnDocument: "after" });
  if (mine) await releaseOnce(mine, "payment not completed");
  return mine;
}
/** Asks Razorpay about this customer's open payments, so a paid order shows up at once, with or without a webhook. */
export async function checkMine(userId) {
  if (!config.razorpay.keySecret) return;
  const open = await Order.find({ userId, status: "payment_pending", "razorpay.orderId": { $type: "string" } }).select("razorpay.orderId").sort({ createdAt: -1 }).limit(3).lean();
  const look = Promise.all(open.map(async (o) => { const p = await findCapturedPayment(o.razorpay.orderId); if (p) await markPaid(o.razorpay.orderId, p.id); })).catch((e) => console.error("payment check", e.message));
  if (open.length) await Promise.race([look, new Promise((r) => setTimeout(r, 4000).unref())]); // a slow answer never holds up the page
}
/** Every two minutes: finds payments we were not told about, and frees stock held by abandoned checkouts. */
export async function sweepPending() {
  const cutoff = new Date(Date.now() - PENDING_MINUTES * 60000), soon = new Date(Date.now() - 60000);
  // "placed" + online + pending is how older versions stored an unpaid order.
  await Order.updateMany({ payMethod: "online", payStatus: "pending", status: "placed" }, { status: "payment_pending" });
  for (const o of await Order.find({ status: "payment_pending", createdAt: { $lt: soon } }).sort({ createdAt: 1 }).limit(50)) {
    try {
      if (o.razorpay?.orderId && config.razorpay.keySecret) {
        const p = await findCapturedPayment(o.razorpay.orderId);
        if (p) { await markPaid(o.razorpay.orderId, p.id); continue; }
      }
    } catch (e) { if (o.createdAt > new Date(Date.now() - 24 * 3600_000)) { console.error("payment check", o.orderId, e.message); continue; } }
    if (o.createdAt > cutoff) continue; // the customer may still be paying
    const gone = await expirePending(o, "Payment was not completed");
    if (gone) orderMail("payment_failed", gone);
  }
}

/* ---------- running an order (admin) ---------- */
// Only these steps are possible. Money and stock follow from them.
export const NEXT = { payment_pending: ["cancelled"], placed: ["confirmed", "cancelled"], confirmed: ["shipped", "cancelled"], shipped: ["delivered", "returned"], delivered: ["returned"], returned: [], cancelled: [] };
/** The steps possible for one order. An online order that was never paid can only be cancelled. */
export const nextFor = (o) => (NEXT[o.status] || []).filter((k) => k === "cancelled" || o.payMethod === "cod" || o.payStatus === "paid");

export async function changeStatus(orderId, to, by, x = {}) {
  const o = await Order.findOne({ orderId });
  if (!o) throw httpError(404, "Order not found.");
  const from = o.status;
  if ((NEXT[from] || []).includes(to) && !nextFor(o).includes(to)) throw httpError(409, "This order was not paid, so it can only be cancelled.");
  if (!(NEXT[from] || []).includes(to)) throw httpError(409, `An order that is ${from.replace("_", " ")} cannot be changed to ${String(to).replace("_", " ")}.`);
  const set = { status: to }; let text = to[0].toUpperCase() + to.slice(1);
  if (to === "shipped") {
    if (!x.courier || !x.number) throw httpError(400, "Enter the courier name and the tracking number.");
    set.tracking = { courier: x.courier, number: x.number, url: /^https:\/\/[^\s"'<>]+$/i.test(x.url || "") ? x.url : "", shippedAt: new Date() };
    text = `Shipped with ${x.courier}, tracking ${x.number}`;
  }
  if (to === "cancelled") {
    if (!x.reason) throw httpError(400, "Enter a reason for cancelling.");
    set.cancelReason = x.reason; text = "Cancelled: " + x.reason;
    if (o.payStatus === "pending") set.payStatus = "failed";
  }
  if (to === "delivered" && o.payMethod === "cod" && x.codCollected) { set.payStatus = "paid"; set.codCollectedAt = new Date(); text += `, ₹${o.total} collected`; }
  if (to === "returned") text = "Returned" + (x.reason ? ": " + x.reason : "");
  const done = await Order.findOneAndUpdate({ _id: o._id, status: from }, { $set: set, $push: { timeline: event(by, text) } }, { returnDocument: "after" });
  if (!done) throw httpError(409, "Someone else just changed this order. Refresh and try again.");
  if (to === "shipped") { await issueInvoice(done); await done.save(); }
  if (to === "cancelled" || (to === "returned" && x.restock !== false)) await releaseOnce(done, to);
  if (["shipped", "delivered", "cancelled"].includes(to)) orderMail(to, done);
  return done;
}

export async function collectCod(orderId, by) {
  const o = await Order.findOneAndUpdate({ orderId, payMethod: "cod", payStatus: "cod", status: { $in: ["shipped", "delivered"] } }, { payStatus: "paid", codCollectedAt: new Date(), paidAt: new Date(), $push: { timeline: event(by, "Cash collected") } }, { returnDocument: "after" });
  if (!o) throw httpError(409, "Cash can be recorded once, for a shipped or delivered COD order.");
  return o;
}

/** Full or partial refund. The amount is set aside first, so two clicks can never refund more than was paid. */
export async function refundOrder(orderId, { amount, note = "", method }, by) {
  const o = await Order.findOne({ orderId });
  if (!o) throw httpError(404, "Order not found.");
  if (o.payStatus !== "paid") throw httpError(409, "This order has not been paid, so there is nothing to refund.");
  if (!["cancelled", "returned", "delivered", "confirmed"].includes(o.status)) throw httpError(409, "Refund an order after it is cancelled, returned or delivered.");
  amount = Math.round(Number(amount) * 100) / 100;
  if (!(amount > 0) || amount > o.total - o.refunded + 0.001) throw httpError(400, `Enter an amount between ₹1 and ₹${o.total - o.refunded}.`);
  const online = o.payMethod === "online" && o.razorpay?.paymentId && method !== "manual", ref = randomUUID();
  const held = await Order.updateOne({ _id: o._id, refunded: o.refunded || { $in: [0, null] } }, { $inc: { refunded: amount }, $push: { refunds: { refundId: ref, amount, method: online ? "razorpay" : "manual", status: "processing", by, at: new Date(), note } } });
  if (!held.modifiedCount) throw httpError(409, "Another refund is being made. Refresh and check before trying again.");
  let id = ref, status = "processed";
  if (online) {
    try { const r = await refundPayment(o.razorpay.paymentId, amount, { orderId }); id = r.id; status = r.status || "processed"; }
    catch (e) {
      // A clear "no" from Razorpay is undone. After a timeout we cannot know, so the amount stays blocked until someone checks.
      if (e.gateway && e.gateway < 500) { await Order.updateOne({ _id: o._id }, { $inc: { refunded: -amount }, $pull: { refunds: { refundId: ref } } }); throw httpError(502, "Razorpay did not accept the refund: " + e.message); }
      await Order.updateOne({ _id: o._id, "refunds.refundId": ref }, { "refunds.$.status": "check in Razorpay", $push: { timeline: event(by, `Refund of ₹${amount}: no clear answer from Razorpay, check there`) } });
      throw httpError(502, "Razorpay did not answer clearly. Check the payment in your Razorpay dashboard before trying again.");
    }
  }
  const creditNote = o.invoice?.no ? await nextNumber("credit") : "";
  const done = await Order.findOneAndUpdate({ _id: o._id, "refunds.refundId": ref }, { "refunds.$.refundId": id, "refunds.$.status": status, "refunds.$.creditNote": creditNote, needsRefund: false, $push: { timeline: event(by, `Refund of ₹${amount} ${online ? "sent through Razorpay" : "recorded (paid outside the site)"}${creditNote ? ", credit note " + creditNote : ""}`) } }, { returnDocument: "after" });
  orderMail("refunded", done, { amount, ref: online && /^rfnd_/.test(id) ? id : "" });
  return done;
}
