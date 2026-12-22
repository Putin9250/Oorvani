import { httpError } from "./http.js";

/** A size price whose original price is below its selling price is a typing mistake and is never used. */
export const badSizePrice = (s) => !(s.price > 0) || (s.mrp > 0 && s.mrp < s.price);

/** The price a customer pays for one size, and the original price to show (never lower than the selling price). */
export function priceFor(p, size = "") {
  const s = (p.sizePrices || []).find((x) => x.size === size && !badSizePrice(x));
  const price = s ? s.price : p.price;
  return { price, mrp: Math.max((s && s.mrp) || p.mrp || 0, price) };
}

/** Problems that must block saving. */
export function priceErrors(p) {
  const out = [];
  if (p.price !== undefined && !(Number(p.price) > 0)) out.push("Enter a selling price above zero.");
  if (p.mrp && p.price && Number(p.mrp) < Number(p.price)) out.push("The original price cannot be lower than the selling price.");
  for (const s of p.sizePrices || []) {
    if (!(Number(s.price) > 0)) out.push(`Size ${s.size}: enter a selling price above zero.`);
    else if (Number(s.mrp) > 0 && Number(s.mrp) < Number(s.price)) out.push(`Size ${s.size}: the original price (₹${s.mrp}) is lower than the selling price (₹${s.price}).`);
  }
  return out;
}
/** Size prices that are more than 50% away from the main price. Allowed only after someone confirms them. */
export const oddSizePrices = (p) => (p.sizePrices || []).filter((s) => Number(s.price) > 0 && p.price > 0 && Math.abs(s.price - p.price) / p.price > 0.5);

export function assertPrices(p, confirmed = false) {
  const errs = priceErrors(p);
  if (errs.length) throw httpError(400, errs.join(" "));
  const odd = oddSizePrices(p);
  if (odd.length && !confirmed) throw httpError(400, `Please confirm: ${odd.map((s) => `size ${s.size} at ₹${s.price}`).join(", ")} is more than 50% away from the main price of ₹${p.price}.`, { code: "CONFIRM_PRICE" });
}
