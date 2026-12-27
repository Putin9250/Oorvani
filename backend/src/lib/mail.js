import { createHmac, timingSafeEqual } from "node:crypto";
import { config, mailEnabled } from "../config.js";
import { Email } from "../models/Ops.js";
import { escHtml as e } from "./http.js";
import { getSettings } from "./settings.js";

const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const MAX_TRIES = 6;

async function send({ to, subject, html, replyTo }) {
  const m = /^(.*)<([^>]+)>$/.exec(config.mail.from), from = m ? { name: m[1].trim() || "Oorvani", email: m[2].trim() } : { name: "Oorvani", email: config.mail.from };
  const [url, headers, body] = config.mail.brevo
    ? ["https://api.brevo.com/v3/smtp/email", { "api-key": config.mail.brevo }, { sender: from, to: [{ email: to }], subject, htmlContent: html, ...(replyTo ? { replyTo: { email: replyTo } } : {}) }]
    : ["https://api.resend.com/emails", { Authorization: "Bearer " + config.mail.resend }, { from: `${from.name} <${from.email}>`, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }];
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Mail provider answered ${r.status}: ${(await r.text()).slice(0, 160)}`);
}

/** Puts an email in the queue and tries to send it now. It never throws, so a mail problem cannot block an order. */
export async function queueMail({ to, subject, html, type, orderId = "", replyTo = "" }) {
  try {
    if (!to || !mailEnabled()) return;
    const doc = await Email.create({ to, subject, html, type, orderId, replyTo });
    attempt(doc).catch(() => {});
  } catch (err) { console.error("mail queue", err.message); }
}
async function attempt(doc) {
  try {
    await send(doc);
    await Email.updateOne({ _id: doc._id }, { status: "sent", tries: doc.tries + 1, error: "", $unset: { html: "" } }); // the body is dropped once sent, to save space
  } catch (err) {
    const tries = doc.tries + 1;
    await Email.updateOne({ _id: doc._id }, { status: tries >= MAX_TRIES ? "failed" : "queued", tries, error: String(err.message).slice(0, 200), nextAt: new Date(Date.now() + Math.min(6 * 60, 2 ** tries) * 60000) });
  }
}
/** Called every few minutes: retries what could not be sent. */
export async function flushMail() {
  if (!mailEnabled()) return;
  const due = await Email.find({ status: "queued", nextAt: { $lte: new Date() } }).sort({ nextAt: 1 }).limit(20).lean();
  for (const d of due) {
    const mine = await Email.findOneAndUpdate({ _id: d._id, tries: d.tries, status: "queued", nextAt: d.nextAt }, { nextAt: new Date(Date.now() + 10 * 60000) });
    if (mine) await attempt(d);
  }
}

const wrap = (title, body, foot = "") => `<div style="background:#F4EFE6;padding:24px;font-family:Segoe UI,Arial,sans-serif;color:#514536"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;padding:26px"><p style="margin:0 0 14px;font-weight:800;font-size:20px;color:#432F81">Oorvani</p><h1 style="font-size:20px;color:#171124;margin:0 0 12px">${title}</h1>${body}</div><p style="max-width:560px;margin:12px auto 0;font-size:12px;color:#7a7060">${foot}</p></div>`;
const button = (href, label) => `<p style="margin:20px 0"><a href="${e(href)}" style="background:#A9360A;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:99px;display:inline-block">${e(label)}</a></p>`;
const items = (o) => `<table style="width:100%;border-collapse:collapse;font-size:14px">${o.items.map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${e(i.name)}${i.color || i.size ? `<br><small>${e([i.color, i.size && "Size " + i.size].filter(Boolean).join(" · "))}</small>` : ""} × ${i.qty}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right">${inr(i.price * i.qty)}</td></tr>`).join("")}<tr><td style="padding:10px 0;font-weight:700">Total</td><td style="padding:10px 0;font-weight:700;text-align:right">${inr(o.total)}</td></tr></table>`;
const T = {
  placed: (o) => ["We have your order " + o.orderId, `<p>Hello ${e(o.address.name)}, thank you for your order. ${o.payMethod === "cod" ? `Please keep ${inr(o.total)} ready to pay on delivery.` : `Your payment has been received.${o.razorpay?.paymentId ? ` Payment ID: <b>${e(o.razorpay.paymentId)}</b>` : ""}`}</p>${items(o)}`],
  payment_failed: (o) => ["Your payment did not go through", `<p>Hello ${e(o.address.name)}, order ${e(o.orderId)} was not paid, so we have cancelled it and returned the pieces to stock. If money left your account, your bank normally returns it by itself; reply to this email if it does not.</p>`],
  shipped: (o) => ["Your order is on its way", `<p>Hello ${e(o.address.name)}, order ${e(o.orderId)} has been handed to ${e(o.tracking?.courier)}.</p><p>Tracking number: <b>${e(o.tracking?.number)}</b></p>${o.tracking?.url ? button(o.tracking.url, "Track the parcel") : ""}`],
  delivered: (o) => ["Your order has been delivered", `<p>Hello ${e(o.address.name)}, order ${e(o.orderId)} is marked as delivered. We hope you love it. If something is not right, you can ask for a return or exchange from your account.</p>`],
  cancelled: (o) => ["Your order has been cancelled", `<p>Hello ${e(o.address.name)}, order ${e(o.orderId)} has been cancelled.${o.cancelReason ? " Reason: " + e(o.cancelReason) + "." : ""}</p>`],
  refunded: (o, x) => ["Your refund is on its way", `<p>Hello ${e(o.address.name)}, we have started a refund of <b>${inr(x.amount)}</b> for order ${e(o.orderId)}. Your bank may take a few days to show it.${x.ref ? ` Refund reference: <b>${e(x.ref)}</b>` : ""}</p>`],
};
/** Sends one order email to the customer. */
export async function orderMail(type, order, extra = {}) {
  const o = order.toObject ? order.toObject() : order;
  if (!o.address?.email || !T[type]) return;
  const [subject, body] = T[type](o, extra), st = await getSettings();
  await queueMail({ to: o.address.email, subject: `${subject} | Oorvani`, type: "order_" + type, orderId: o.orderId, replyTo: st.store.email, html: wrap(e(subject), body + button(`${config.webUrl}/account`, "View my orders"), `Order ${e(o.orderId)}`) });
}
export async function storeMail(subject, bodyHtml, type, orderId = "", replyTo = "") {
  const to = config.mail.notify || (await getSettings()).store.email;
  await queueMail({ to, subject, type, orderId, replyTo, html: wrap(e(subject), bodyHtml) });
}
export const newOrderMail = (o) => storeMail(`New order ${o.orderId}: ${inr(o.total)} (${o.payMethod === "cod" ? "COD" : "paid online"})`, `<p>${e(o.address.name)}, ${e(o.address.phone)}, ${e(o.address.city)} ${e(o.address.pin)}</p>${o.razorpay?.paymentId ? `<p>Razorpay payment ID: ${e(o.razorpay.paymentId)}</p>` : ""}${items(o)}${button(config.webUrl + "/admin#/orders", "Open orders")}`, "store_new_order", o.orderId);
export const plainMail = (to, subject, html, type) => queueMail({ to, subject: subject + " | Oorvani", type, html: wrap(e(subject), html) });

const sign = (email) => createHmac("sha256", "unsubscribe:" + config.adminKey).update(email).digest("base64url").slice(0, 32);
export const unsubscribeUrl = (email) => `${config.webUrl}/api/subscribers/unsubscribe?e=${encodeURIComponent(Buffer.from(email).toString("base64url"))}&t=${sign(email)}`;
export function readUnsubscribe(q) {
  const email = Buffer.from(String(q.e || ""), "base64url").toString("utf8"), a = Buffer.from(sign(email)), b = Buffer.from(String(q.t || ""));
  return a.length === b.length && timingSafeEqual(a, b) ? email : null;
}
