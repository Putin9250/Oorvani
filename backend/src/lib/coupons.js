import { Coupon } from "../models/Ops.js";
import { Order } from "../models/Order.js";
import { httpError, str } from "./http.js";

export const codeOf = (c) => str(c, 30).toUpperCase().replace(/[^A-Z0-9-]/g, "");

/** Checks a code for this customer and bag. Returns { coupon, discount } or throws a message for the customer. */
export async function checkCoupon(code, subtotal, userId) {
  const c = await Coupon.findOne({ code: codeOf(code), active: true }).lean(), now = new Date();
  if (!c || (c.startsAt && c.startsAt > now)) throw httpError(400, "This coupon code is not valid.");
  if (c.endsAt && c.endsAt < now) throw httpError(400, "This coupon has expired.");
  if (c.usageLimit && c.used >= c.usageLimit) throw httpError(400, "This coupon has been fully used.");
  if (subtotal < (c.minTotal || 0)) throw httpError(400, `Add items worth ₹${(c.minTotal - subtotal).toLocaleString("en-IN")} more to use this coupon.`);
  if (c.perCustomer && userId && (await Order.countDocuments({ userId, coupon: c.code, status: { $nin: ["cancelled", "payment_pending"] } })) >= c.perCustomer) throw httpError(400, "You have already used this coupon.");
  let d = c.type === "flat" ? c.value : Math.floor((subtotal * c.value) / 100);
  if (c.maxDiscount) d = Math.min(d, c.maxDiscount);
  return { coupon: c, discount: Math.max(0, Math.min(d, subtotal - 1)) };
}
/** Takes one use of the coupon; false when someone else took the last one. */
export async function takeCoupon(c) {
  const r = await Coupon.updateOne({ _id: c._id, active: true, ...(c.usageLimit ? { used: { $lt: c.usageLimit } } : {}) }, { $inc: { used: 1 } });
  return r.modifiedCount === 1;
}
export const giveBackCoupon = (code) => (code ? Coupon.updateOne({ code, used: { $gt: 0 } }, { $inc: { used: -1 } }) : null);
