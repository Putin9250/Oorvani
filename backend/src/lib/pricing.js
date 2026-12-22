import { Product } from "../models/Product.js";
import { httpError, str, isEmail } from "./http.js";
import { priceFor } from "./prices.js";
import { skuOf } from "./variants.js";
import { stateName, stateOfPin } from "./states.js";
export { httpError };

/** Rebuilds the order from the catalogue. Prices, names and stock always come from the database. */
export async function priceItems(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length || rawItems.length > 30) throw httpError(400, "Your bag is empty.");
  const items = new Map();
  for (const r of rawItems) {
    const qty = Number(r?.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw httpError(400, "Invalid quantity.");
    const p = await Product.findOne({ slug: str(r.id, 200), active: true }).lean();
    if (!p) throw httpError(400, "A product in your bag is no longer available.");
    const color = str(r.color, 80), size = str(r.size, 40);
    if (p.colours.length && !p.colours.some((c) => c.name === color)) throw httpError(400, `Please choose a colour for ${p.name}.`);
    if (p.sizes.length && !p.sizes.includes(size)) throw httpError(400, `Please choose a size for ${p.name}.`);
    const c = p.colours.length ? color : "", z = p.sizes.length ? size : "", key = [p.slug, c, z].join("|"), had = items.get(key);
    if (had) { had.qty += qty; if (had.qty > 10) throw httpError(400, "You can order up to 10 of one piece."); continue; }
    const photo = (p.imageMeta || []).find((m) => m.colour && m.colour === c && p.images.includes(m.url))?.url || p.images[0] || "";
    items.set(key, { slug: p.slug, name: p.name, image: photo, ...priceFor(p, z), qty, color: c, size: z, sku: skuOf(p.slug, c, z), hsn: p.hsn || "", gstRate: p.gstRate ?? undefined });
  }
  const list = [...items.values()];
  return { items: list, subtotal: list.reduce((s, i) => s + i.price * i.qty, 0) };
}

/** Refuses an address outside the delivery area set in store.config.js (delivery.states). */
export function checkArea(addr, st) {
  const ok = st.delivery.states || [];
  if (!ok.length) return;
  const byPin = stateOfPin(addr.pin), list = ok.length === 1 ? ok[0] : ok.slice(0, -1).join(", ") + " and " + ok.at(-1);
  if (!ok.includes(addr.state) || (byPin && !ok.includes(byPin))) throw httpError(400, `Sorry, we deliver only in ${list} for now.${byPin && !ok.includes(byPin) ? " This PIN code is in " + byPin + "." : ""}`, { code: "AREA" });
}
export function cleanAddress(a = {}) {
  a = a && typeof a === "object" ? a : {};
  const out = {
    name: str(a.name, 80), phone: str(a.phone, 10), email: str(a.email, 120), line1: str(a.line1), line2: str(a.line2),
    city: str(a.city, 80), state: stateName(a.state) || str(a.state, 80), pin: str(a.pin, 6), type: a.type === "Work" ? "Work" : "Home",
  };
  if (!out.name || !out.line1 || !out.city || !out.state) throw httpError(400, "Please complete the delivery address.");
  if (!/^[6-9]\d{9}$/.test(out.phone)) throw httpError(400, "Enter a valid 10-digit mobile number.");
  if (!/^\d{6}$/.test(out.pin)) throw httpError(400, "Enter a valid 6-digit PIN code.");
  if (out.email && !isEmail(out.email)) throw httpError(400, "Enter a valid email address.");
  return out;
}
