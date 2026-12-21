import { Router } from "express";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { requireUser } from "../lib/auth.js";
import { priceItems, cleanAddress, httpError } from "../lib/pricing.js";
import { createRazorpayOrder, verifySignature } from "../lib/razorpay.js";
import { config } from "../config.js";

const r = Router();
const newOrderId = () => "OV" + Date.now().toString().slice(-8) + Math.floor(Math.random() * 90 + 10);

/** Reserves stock atomically (per colour + size when the product tracks variants). Rolls back if any line is short. */
async function reserveStock(items) {
  const done = [];
  for (const i of items) {
    const tracked = await Product.exists({ slug: i.slug, "variants.0": { $exists: true } });
    const ok = tracked
      ? await Product.findOneAndUpdate({ slug: i.slug, variants: { $elemMatch: { color: i.color || "", size: i.size || "", stock: { $gte: i.qty } } } }, { $inc: { "variants.$.stock": -i.qty, stock: -i.qty } })
      : await Product.findOneAndUpdate({ slug: i.slug, stock: { $gte: i.qty } }, { $inc: { stock: -i.qty } });
    if (!ok) { await releaseStock(done); throw httpError(409, `Sorry, ${i.name}${i.color || i.size ? " (" + [i.color, i.size].filter(Boolean).join(", ") + ")" : ""} is out of stock.`); }
    done.push(i);
  }
}
export async function releaseStock(items) {
  for (const i of items) {
    const r = await Product.updateOne({ slug: i.slug, variants: { $elemMatch: { color: i.color || "", size: i.size || "" } } }, { $inc: { "variants.$.stock": i.qty, stock: i.qty } });
    if (!r.matchedCount) await Product.updateOne({ slug: i.slug }, { $inc: { stock: i.qty } });
  }
}

// POST /api/orders  { items:[{id,color,size,qty}], address:{...}, pay:"online"|"cod" }
r.post("/", requireUser, async (req, res, next) => {
  try {
    const pay = req.body.pay === "cod" ? "cod" : "online";
    const address = cleanAddress(req.body.address);
    const { items, total } = await priceItems(req.body.items);
    await reserveStock(items);
    let order;
    try {
      order = await Order.create({
        orderId: newOrderId(), userId: req.userId, items, total, address, payMethod: pay,
        payStatus: pay === "cod" ? "cod" : "pending", status: pay === "cod" ? "confirmed" : "placed",
      });
      if (pay === "cod") return res.status(201).json({ order });
      const rz = await createRazorpayOrder({ amountRupees: total, receipt: order.orderId, notes: { orderId: order.orderId } });
      order.razorpay = { orderId: rz.id };
      await order.save();
      res.status(201).json({ order, razorpay: { keyId: config.razorpay.keyId, orderId: rz.id, amount: rz.amount, currency: rz.currency } });
    } catch (e) {
      await releaseStock(items);
      if (order) await Order.updateOne({ _id: order._id }, { payStatus: "failed", status: "cancelled", stockReleased: true });
      throw e;
    }
  } catch (e) { next(e); }
});

// POST /api/orders/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
r.post("/verify", async (req, res, next) => {
  try {
    const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
    if (!verifySignature({ orderId: oid, paymentId: pid, signature: sig })) throw httpError(400, "Payment verification failed.");
    const order = await Order.findOneAndUpdate(
      { "razorpay.orderId": oid, payStatus: { $in: ["pending", "paid"] } },
      { payStatus: "paid", status: "confirmed", "razorpay.paymentId": pid },
      { new: true }
    );
    if (!order) throw httpError(404, "Order not found.");
    res.json({ order });
  } catch (e) { next(e); }
});

// Signed-in customer's orders (Clerk)
r.get("/mine", requireUser, async (req, res, next) => {
  try { res.json({ orders: await Order.find({ userId: req.userId, payStatus: { $ne: "failed" } }).sort({ createdAt: -1 }).limit(100).lean() }); }
  catch (e) { next(e); }
});

r.get("/:orderId", requireUser, async (req, res, next) => {
  try {
    const o = await Order.findOne({ orderId: req.params.orderId, userId: req.userId }).lean();
    if (!o) return res.status(404).json({ error: "Order not found." });
    res.json({ order: o });
  } catch (e) { next(e); }
});

export default r;
