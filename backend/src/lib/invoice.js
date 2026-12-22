import { Counter } from "../models/Ops.js";
import { getSettings } from "./settings.js";
import { stateName } from "./states.js";

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Indian financial year of a date, e.g. "2026-27" (April to March, India time). */
export function financialYear(d = new Date()) {
  const ist = new Date(d.getTime() + 330 * 60000), y = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
}
/** The next number of a series. The counter is atomic, so two requests never get the same one. */
export async function nextNumber(kind, d = new Date()) {
  const fy = financialYear(d), c = await Counter.findOneAndUpdate({ _id: `${kind}-${fy}` }, { $inc: { seq: 1 } }, { returnDocument: "after", upsert: true });
  return `${kind === "credit" ? "CN" : "OV"}/${fy}/${String(c.seq).padStart(4, "0")}`;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"], TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
export function inWords(n) {
  const two = (x) => (x < 20 ? ONES[x] : TENS[Math.floor(x / 10)] + (x % 10 ? " " + ONES[x % 10] : ""));
  const go = (x) => {
    const out = [];
    for (const [div, w] of [[1e7, "Crore"], [1e5, "Lakh"], [1000, "Thousand"], [100, "Hundred"]]) { const q = Math.floor(x / div); if (q) { out.push((q > 99 ? go(q) : two(q)) + " " + w); x %= div; } }
    if (x) out.push(two(x));
    return out.join(" ");
  };
  return "Rupees " + (go(Math.round(n)) || "Zero") + " Only";
}

/** Works out the bill. Prices already include GST, so the tax is taken out of the amount. The discount is shared across the items. */
export function buildLines(order, seller) {
  const sub = order.items.reduce((s, i) => s + i.price * i.qty, 0), gst = !!seller.gstin;
  const from = stateName(seller.state), to = stateName(order.address.state), intra = gst && !!from && from === to;
  let left = order.discount || 0;
  const lines = order.items.map((i, k) => {
    const gross = i.price * i.qty, disc = k === order.items.length - 1 ? left : r2(((order.discount || 0) * gross) / (sub || 1));
    left = r2(left - disc);
    const amount = r2(gross - disc), rate = gst ? i.gstRate ?? null : null;
    const taxable = rate === null ? amount : r2(amount / (1 + rate / 100)), tax = r2(amount - taxable);
    return { name: i.name, meta: [i.color, i.size && "Size " + i.size].filter(Boolean).join(" · "), hsn: i.hsn || "", qty: i.qty, rate: i.price, discount: disc, amount, gstRate: rate, taxable, tax };
  });
  const tax = r2(lines.reduce((s, l) => s + l.tax, 0)), half = r2(tax / 2);
  return { lines, taxable: r2(lines.reduce((s, l) => s + l.taxable, 0)), tax, cgst: intra ? half : 0, sgst: intra ? r2(tax - half) : 0, igst: gst && !intra ? tax : 0, intra, showTax: gst && lines.every((l) => l.gstRate !== null) };
}

/** Issues the invoice once and freezes it on the order: later changes to products or settings never alter it. */
export async function issueInvoice(order, now = new Date()) {
  if (order.invoice?.no) return order.invoice;
  const { store: s } = await getSettings();
  const seller = { brand: s.brand, legalName: s.legalName, address: [s.address, s.city, s.state].filter(Boolean).join(", "), state: s.state, gstin: s.gstin, email: s.email };
  const plain = order.toObject ? order.toObject() : order;
  order.invoice = { no: await nextNumber("invoice", now), date: now, seller, placeOfSupply: stateName(plain.address.state) || plain.address.state, ...buildLines(plain, seller), discount: plain.discount || 0, shipping: plain.shipping || 0, codFee: plain.codFee || 0, total: plain.total, words: inWords(plain.total) };
  order.markModified?.("invoice");
  return order.invoice;
}
