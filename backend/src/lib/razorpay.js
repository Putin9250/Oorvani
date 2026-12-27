import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";

async function call(path, method = "GET", body, headers = {}) {
  const res = await fetch("https://api.razorpay.com/v1" + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString("base64"), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data?.error?.description || "Razorpay request failed"); e.gateway = res.status; throw e; }
  return data;
}

/** Creates a Razorpay order. amountRupees is converted to paise. */
export const createRazorpayOrder = ({ amountRupees, receipt, notes = {} }) => call("/orders", "POST", { amount: Math.round(amountRupees * 100), currency: "INR", receipt, notes });

/** The successful payment of a Razorpay order, or null. Used when the customer closed the browser before we heard back.
    If the Razorpay account does not collect money by itself, an approved payment is collected here. */
export async function findCapturedPayment(rzOrderId) {
  const r = await call(`/orders/${encodeURIComponent(rzOrderId)}/payments`);
  const list = r.items || [], done = list.find((p) => p.status === "captured"), ok = !done && list.find((p) => p.status === "authorized");
  return done || (ok ? call(`/payments/${encodeURIComponent(ok.id)}/capture`, "POST", { amount: ok.amount, currency: ok.currency }) : null);
}
export const getPayment = (id) => call(`/payments/${encodeURIComponent(id)}`);
/** How a customer paid, in words: { method: "UPI", detail: "asha@okhdfc" } or { method: "Card", detail: "Visa credit •••• 1111" }. */
export function payWay(p = {}) {
  const method = { upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Wallet", emi: "EMI", paylater: "Pay later", cardless_emi: "Cardless EMI", bank_transfer: "Bank transfer" }[p.method] || String(p.method || "");
  const c = p.card || {}, detail = p.method === "upi" ? p.vpa || p.upi?.vpa || "" : p.method === "card" || p.method === "emi" ? [c.network, c.type, c.last4 && "•••• " + c.last4].filter(Boolean).join(" ") : p.method === "netbanking" ? p.bank || "" : p.method === "wallet" ? p.wallet || "" : "";
  return { method: method.slice(0, 30), detail: String(detail).slice(0, 80) };
}
export const refundPayment = (paymentId, amountRupees, notes = {}) => call(`/payments/${encodeURIComponent(paymentId)}/refund`, "POST", { amount: Math.round(amountRupees * 100), notes });

const same = (expected, given) => { const a = Buffer.from(expected), b = Buffer.from(String(given || "")); return a.length === b.length && timingSafeEqual(a, b); };

/** Verifies the checkout signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifySignature({ orderId, paymentId, signature }) {
  if (typeof orderId !== "string" || typeof paymentId !== "string" || !orderId || !paymentId || !signature || !config.razorpay.keySecret) return false;
  return same(createHmac("sha256", config.razorpay.keySecret).update(`${orderId}|${paymentId}`).digest("hex"), signature);
}
/** Verifies a webhook call against RAZORPAY_WEBHOOK_SECRET. rawBody must be the untouched request body. */
export function verifyWebhook(rawBody, signature) {
  if (!config.razorpay.webhookSecret || !rawBody) return false;
  return same(createHmac("sha256", config.razorpay.webhookSecret).update(rawBody).digest("hex"), signature);
}
