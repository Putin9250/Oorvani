import { Router } from "express";
import rateLimit from "express-rate-limit";
import { Order } from "../models/Order.js";
import { requireUser } from "../lib/auth.js";
import { priceItems, cleanAddress, checkArea } from "../lib/pricing.js";
import { h, httpError, str } from "../lib/http.js";
import { findCapturedPayment, verifySignature, verifyWebhook } from "../lib/razorpay.js";
import { checkCoupon, takeCoupon } from "../lib/coupons.js";
import { getSettings, shippingFor } from "../lib/settings.js";
import { placeOrder, reuseOrder, dropOtherPending, markPaid, checkMine, fingerprintOf, customerView } from "../lib/orders.js";
import { storeMail } from "../lib/mail.js";
import { escHtml } from "../lib/http.js";

const r = Router();

/** Everything that makes up the amount to pay. */
async function quote(body, userId) {
  const pay = body.pay === "cod" ? "cod" : "online", st = await getSettings();
  const { items, subtotal } = await priceItems(body.items);
  let discount = 0, coupon = null;
  if (body.coupon && st.features.coupons) ({ discount, coupon } = await checkCoupon(body.coupon, subtotal, userId));
  const shipping = shippingFor(st, subtotal - discount), codFee = pay === "cod" ? st.payments.codFee : 0;
  const total = subtotal - discount + shipping + codFee;
  if (pay === "cod") {
    if (!st.payments.codEnabled) throw httpError(400, "Cash on Delivery is not available right now. Please pay online.");
    if (st.payments.codLimit && total > st.payments.codLimit) throw httpError(400, `Cash on Delivery is available for orders up to ₹${st.payments.codLimit.toLocaleString("en-IN")}. Please pay online.`);
  }
  return { pay, items, subtotal, discount, coupon, shipping, codFee, total };
}

// POST /api/orders/quote  { items, pay, coupon }  -> the exact amount, before ordering
r.post("/quote", requireUser, h(async (req, res) => { const { coupon, items, ...q } = await quote(req.body, req.userId); res.json({ ...q, coupon: coupon?.code || "" }); }));

// POST /api/orders  { items:[{id,color,size,qty}], address:{...}, pay:"online"|"cod", coupon, expect, key }
r.post("/", requireUser, rateLimit({ windowMs: 60_000, limit: 10, keyGenerator: (req) => req.userId, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts. Please wait a minute and try again." } }), h(async (req, res) => {
  const address = cleanAddress(req.body.address), key = str(req.body.key, 60) || undefined;
  checkArea(address, await getSettings());
  const q = await quote(req.body, req.userId);
  // The customer agreed to a certain amount. If it changed meanwhile, they see the new one before anything is charged.
  if (req.body.expect !== undefined && Number(req.body.expect) !== q.total) throw httpError(409, `The total has changed to ₹${q.total.toLocaleString("en-IN")}. Please check your order and place it again.`, { code: "PRICE_CHANGED", total: q.total });
  const fingerprint = fingerprintOf(req.userId, q.items, q.coupon?.code, q.total);
  const again = await reuseOrder({ userId: req.userId, key, fingerprint, pay: q.pay, address });
  if (again) return res.json({ ...again, order: customerView(again.order) });
  await dropOtherPending(req.userId);
  if (q.coupon && !(await takeCoupon(q.coupon))) throw httpError(400, "This coupon has been fully used.");
  const taken = key && (await Order.exists({ userId: req.userId, idempotencyKey: key }));
  const out = await placeOrder({ userId: req.userId, items: q.items, subtotal: q.subtotal, discount: q.discount, coupon: q.coupon?.code || "", shipping: q.shipping, codFee: q.codFee, total: q.total, address, payMethod: q.pay, fingerprint, idempotencyKey: taken ? undefined : key });
  res.status(201).json({ ...out, order: customerView(out.order) });
}));

// POST /api/orders/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
r.post("/verify", h(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!verifySignature({ orderId, paymentId, signature })) throw httpError(400, "Payment verification failed.");
  const order = await markPaid(orderId, paymentId);
  if (!order) throw httpError(404, "Order not found.");
  res.json({ order: customerView(order) });
  findCapturedPayment(orderId).catch((e) => console.error("collect payment", orderId, e.message)); // collects the money when Razorpay is set to "manual capture"
}));

// Signed-in customer's orders (Clerk). Unpaid attempts are left out, and so are orders of other apps that share the database (they have no orderId).
r.get("/mine", requireUser, h(async (req, res) => {
  await checkMine(req.userId);
  const list = await Order.find({ userId: req.userId, orderId: { $type: "string" }, payStatus: { $nin: ["failed", "pending"] } }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ orders: list.map(customerView) });
}));
r.get("/:orderId", requireUser, h(async (req, res) => {
  const o = await Order.findOne({ orderId: str(req.params.orderId, 40), userId: req.userId }).lean();
  if (!o) throw httpError(404, "Order not found.");
  res.json({ order: customerView(o) });
}));
// POST /api/orders/:orderId/return  { kind:"return"|"exchange", reason }
r.post("/:orderId/return", requireUser, h(async (req, res) => {
  const kind = req.body.kind === "exchange" ? "exchange" : "return", reason = str(req.body.reason, 600);
  if (reason.length < 5) throw httpError(400, "Tell us briefly what is wrong.");
  const o = await Order.findOne({ orderId: str(req.params.orderId, 40), userId: req.userId });
  if (!o) throw httpError(404, "Order not found.");
  const delivered = o.timeline.filter((t) => /^Delivered/.test(t.text)).pop()?.at || o.updatedAt;
  if (o.status !== "delivered" || o.returnRequest) throw httpError(409, o.returnRequest ? "You have already asked for this." : "You can ask for a return once the order is delivered.");
  if (Date.now() - new Date(delivered) > 7 * 86400_000) throw httpError(409, "The 7-day return period for this order has ended. Please contact us.");
  o.returnRequest = { kind, reason, status: "requested", at: new Date(), updatedAt: new Date() };
  o.timeline.push({ at: new Date(), by: "customer", text: `Asked for ${kind === "return" ? "a return" : "an exchange"}: ${reason}` });
  await o.save();
  storeMail(`${kind === "return" ? "Return" : "Exchange"} request for ${o.orderId}`, `<p>${escHtml(o.address.name)}, ${escHtml(o.address.phone)}</p><p>${escHtml(reason)}</p>`, "store_return", o.orderId, o.address.email);
  res.json({ order: customerView(o) });
}));

/** Razorpay calls this even when the customer has closed the browser. It needs the raw body, so app.js mounts it before the JSON parser. */
export const razorpayWebhook = h(async (req, res) => {
  if (!verifyWebhook(req.body, req.headers["x-razorpay-signature"])) throw httpError(400, "Bad signature.");
  const ev = JSON.parse(req.body.toString("utf8")), pay = ev.payload?.payment?.entity, ref = ev.payload?.refund?.entity;
  if ((ev.event === "payment.captured" || ev.event === "order.paid") && typeof pay?.order_id === "string") {
    const o = await Order.findOne({ "razorpay.orderId": pay.order_id }).lean();
    if (o && pay.amount === Math.round(o.total * 100)) await markPaid(pay.order_id, String(pay.id));
    else if (o) console.error("webhook: amount does not match", o.orderId);
  }
  if ((ev.event === "refund.processed" || ev.event === "refund.failed") && typeof ref?.id === "string") {
    await Order.updateOne({ "refunds.refundId": ref.id }, { "refunds.$.status": ev.event === "refund.failed" ? "failed, check in Razorpay" : "processed" });
  }
  res.json({ ok: true });
});

export default r;
