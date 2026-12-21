import { Product } from "../models/Product.js";

/** Rebuilds the order from the catalogue. Prices, names and stock always come from the database. */
export async function priceItems(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 30) throw httpError(400, "Your bag is empty.");
  const items = [];
  for (const r of rawItems) {
    const qty = Number(r.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw httpError(400, "Invalid quantity.");
    const p = await Product.findOne({ slug: String(r.id), active: true }).lean();
    if (!p) throw httpError(400, "A product in your bag is no longer available.");
    const color = String(r.color || ""), size = String(r.size || "");
    if (p.colours.length && !p.colours.some((c) => c.name === color)) throw httpError(400, `Please choose a colour for ${p.name}.`);
    if (p.sizes.length && !p.sizes.includes(size)) throw httpError(400, `Please choose a size for ${p.name}.`);
    const sp = (p.sizePrices || []).find((x) => x.size === size && x.price > 0);
    items.push({ slug: p.slug, name: p.name, image: p.images[0] || "", price: sp ? sp.price : p.price, mrp: sp ? (sp.mrp || p.mrp) : p.mrp, qty, color: p.colours.length ? color : "", size: p.sizes.length ? size : "" });
  }
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  return { items, total };
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);

export function cleanAddress(a = {}) {
  const out = {
    name: str(a.name, 80), phone: str(a.phone, 10), email: str(a.email, 120), line1: str(a.line1), line2: str(a.line2),
    city: str(a.city, 80), state: str(a.state, 80), pin: str(a.pin, 6), type: a.type === "Work" ? "Work" : "Home",
  };
  if (!out.name || !out.line1 || !out.city || !out.state) throw httpError(400, "Please complete the delivery address.");
  if (!/^[6-9]\d{9}$/.test(out.phone)) throw httpError(400, "Enter a valid 10-digit mobile number.");
  if (!/^\d{6}$/.test(out.pin)) throw httpError(400, "Enter a valid 6-digit PIN code.");
  if (out.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) throw httpError(400, "Enter a valid email address.");
  return out;
}
