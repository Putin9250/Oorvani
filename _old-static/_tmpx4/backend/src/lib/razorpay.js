import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";


/** Creates a Razorpay order. amountRupees is converted to paise. */
export async function createRazorpayOrder({ amountRupees, receipt, notes = {} }) {
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString("base64"),
    },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: "INR", receipt, notes }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description || "Razorpay order creation failed");
  return data; // { id, amount, currency, ... }
}

/** Verifies the checkout signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifySignature({ orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = createHmac("sha256", config.razorpay.keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(String(signature));
  return a.length === b.length && timingSafeEqual(a, b);
}
