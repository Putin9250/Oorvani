import { Product } from "../models/Product.js";
import { StockMove, Redirect } from "../models/Ops.js";
import { httpError, slugOf, str, num } from "./http.js";
import { assertPrices } from "./prices.js";
import { withVariants, variantDiff } from "./variants.js";
import { notifyBackInStock } from "./orders.js";
import { okImage, PHOTO_RULE } from "./photos.js";

const list = (v, max, n) => (Array.isArray(v) ? v : []).map((x) => str(x, max)).filter(Boolean).slice(0, n);

/** Keeps only known fields and cleans them, so nothing unexpected (or any database operator) can be stored. */
export function cleanProduct(b = {}) {
  const o = {}, has = (k) => b[k] !== undefined && b[k] !== null;
  if (has("slug")) o.slug = slugOf(b.slug);
  if (has("name")) o.name = str(b.name, 160);
  if (has("category")) o.category = slugOf(b.category);
  if (has("categoryLabel")) o.categoryLabel = str(b.categoryLabel, 60);
  if (has("collections")) o.collections = [...new Set(list(b.collections, 60, 20).map(slugOf))];
  if (has("tags")) o.tags = list(b.tags, 40, 30);
  if (has("price")) o.price = Math.round(num(b.price));
  if (has("mrp")) o.mrp = Math.round(num(b.mrp));
  if (has("images")) { o.images = [...new Set(list(b.images, 500, 40))]; if (o.images.some((u) => !okImage(u))) throw httpError(400, PHOTO_RULE); }
  if (has("imageMeta")) o.imageMeta = (Array.isArray(b.imageMeta) ? b.imageMeta : []).slice(0, 40).map((m) => ({ url: str(m?.url, 500), alt: str(m?.alt, 160), colour: str(m?.colour, 40) })).filter((m) => m.url && (m.alt || m.colour));
  if (has("colours")) o.colours = (Array.isArray(b.colours) ? b.colours : []).slice(0, 30).map((c) => ({ name: str(c?.name, 40), hex: /^#[0-9a-f]{3,8}$/i.test(c?.hex || "") ? c.hex : "#cccccc" })).filter((c) => c.name);
  if (has("sizes")) o.sizes = [...new Set(list(b.sizes, 20, 30))];
  if (has("ownSizeOrder")) o.ownSizeOrder = b.ownSizeOrder === true;
  if (has("sizePrices")) o.sizePrices = (Array.isArray(b.sizePrices) ? b.sizePrices : []).slice(0, 30).map((s) => ({ size: str(s?.size, 20), price: Math.round(num(s?.price)), mrp: Math.round(num(s?.mrp)) })).filter((s) => s.size && (s.price || s.mrp));
  if (has("variants")) o.variants = (Array.isArray(b.variants) ? b.variants : []).slice(0, 300).map((v) => ({ color: str(v?.color, 40), size: str(v?.size, 20), stock: Math.floor(num(v?.stock, 0, 1e6)) }));
  if (has("stock")) o.stock = Math.floor(num(b.stock, 0, 1e6));
  if (has("active")) o.active = b.active === true || /^(true|yes|1)$/i.test(String(b.active));
  if (has("description")) o.description = str(b.description, 6000);
  if (has("hsn")) o.hsn = str(b.hsn, 12).replace(/[^0-9]/g, "");
  if (b.gstRate !== undefined) o.gstRate = b.gstRate === "" || b.gstRate === null ? null : num(b.gstRate, 0, 40);
  if (has("attrs") && typeof b.attrs === "object") o.attrs = Object.fromEntries(Object.entries(b.attrs).slice(0, 60).filter(([k]) => /^[a-z0-9_]{1,60}$/i.test(k)).map(([k, v]) => [k, typeof v === "boolean" || typeof v === "number" ? v : str(v, 2000)]));
  return o;
}

/** Checks one product against the rules and returns the exact update to store. Throws a message for the person editing. */
export function prepareProduct(body, existing, { confirmed = false } = {}) {
  const set = cleanProduct(body), full = { ...(existing || {}), ...set };
  if (!full.slug) throw httpError(400, "A web address (slug) is required.");
  if (!full.name || !full.category) throw httpError(400, "Name and category are required.");
  if (!full.categoryLabel) set.categoryLabel = full.categoryLabel = full.category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  if (!full.mrp) set.mrp = full.mrp = full.price;
  if (set.sizes) set.sizePrices = full.sizePrices = (full.sizePrices || []).filter((s) => set.sizes.includes(s.size));
  if (!existing || set.price !== undefined || set.mrp !== undefined || set.sizePrices !== undefined) assertPrices(full, confirmed);
  // A product cannot be on sale without a photo.
  if (full.active !== false && !(full.images || []).length && (!existing || set.active === true || set.images !== undefined)) throw httpError(400, "Add at least one photo before showing this product on the website, or save it as hidden.", { code: "NEEDS_PHOTO" });
  if (!existing && set.active === undefined) set.active = true;
  // A new product on the shop needs a counted number for every size and colour. 0 is fine, but it has to be entered.
  if (!existing && set.active) {
    const n = Math.max(1, full.colours?.length || 0) * Math.max(1, full.sizes?.length || 0), options = !!(full.colours?.length || full.sizes?.length);
    if (options ? (set.variants || []).length < n : set.stock === undefined && !set.variants?.length) throw httpError(400, options ? "Enter the pieces in stock for every size and colour (0 if there are none), or save it as hidden." : "Enter the pieces in stock (0 if there are none), or save it as hidden.", { code: "NEEDS_STOCK" });
  }
  return withVariants(set, existing);
}

export async function recordStock(before, after, by, reason) {
  const diff = after.variants?.length || before?.variants?.length ? variantDiff(before?.variants?.length ? before.variants : [], after.variants || []) : after.stock !== (before?.stock || 0) ? [{ color: "", size: "", change: after.stock - (before?.stock || 0) }] : [];
  if (!diff.length) return;
  await StockMove.insertMany(diff.map((d) => ({ slug: after.slug, ...d, reason, by }))).catch((e) => console.error("stock history", e.message));
  if (diff.some((d) => d.change > 0)) notifyBackInStock([after.slug]);
}

/** Gives a product a new web address and keeps the old one working. */
export async function renameProduct(from, to) {
  to = slugOf(to);
  if (!to) throw httpError(400, "Enter a web address.");
  if (await Product.exists({ slug: to })) throw httpError(409, "Another product already uses that web address.");
  await Product.updateOne({ slug: from }, { slug: to });
  await Redirect.updateMany({ to: "/product/" + from }, { to: "/product/" + to });
  await Redirect.deleteOne({ from: "/product/" + to });
  await Redirect.updateOne({ from: "/product/" + from }, { to: "/product/" + to }, { upsert: true });
  return to;
}
