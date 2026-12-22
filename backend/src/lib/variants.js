// Stock per colour + size combination. A product with no colours or no sizes simply has fewer combinations.
export const gridOf = (colours = [], sizes = []) => {
  const cs = colours.length ? colours.map((c) => c.name) : [""], ss = sizes.length ? sizes : [""];
  return cs.flatMap((color) => ss.map((size) => ({ color, size })));
};
const n0 = (v) => Math.max(0, Math.floor(Number(v) || 0));
const keyOf = (v) => (v.color || "") + "\u0000" + (v.size || "");
export const totalStock = (variants = []) => variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);

/** A readable code for one combination, e.g. NOOR-IVORY-BLOOM-KURTA/IVORY/M. */
export const skuOf = (slug, color, size) => [slug, color, size].filter(Boolean).map((x) => String(x).toUpperCase().replace(/[^A-Z0-9]+/g, "-")).join("/");

/** Builds the full grid from the numbers given. A combination that was not given counts as sold out. */
export function rebuildVariants(colours, sizes, given = []) {
  const have = new Map((given || []).map((v) => [keyOf(v), v.stock]));
  return gridOf(colours, sizes).map((g) => ({ ...g, stock: n0(have.get(keyOf(g))) }));
}

/**
 * Adds variants and the matching total to a product update.
 * When nobody has entered stock per colour and size yet, the product keeps its single total: numbers are never guessed.
 */
export function withVariants(set, existing) {
  if (set.variants === undefined && set.colours === undefined && set.sizes === undefined) {
    if (set.stock === undefined || !existing?.variants?.length) return set;
    const { stock, ...rest } = set; // the total always follows the per-size numbers
    return rest;
  }
  const colours = set.colours ?? existing?.colours ?? [], sizes = set.sizes ?? existing?.sizes ?? [];
  const given = (Array.isArray(set.variants) ? set.variants : existing?.variants ?? []).map((v) => ({ color: String(v.color ?? ""), size: String(v.size ?? ""), stock: v.stock }));
  if (!given.length) {
    if (!colours.length && !sizes.length) { const stock = n0(set.stock ?? existing?.stock); return { ...set, variants: [{ color: "", size: "", stock }], stock }; }
    return { ...set, variants: [], stock: n0(set.stock ?? existing?.stock) };
  }
  // A plain product (no options) is edited through its total.
  if (!colours.length && !sizes.length && set.variants === undefined && set.stock !== undefined) return { ...set, variants: [{ color: "", size: "", stock: n0(set.stock) }], stock: n0(set.stock) };
  const variants = rebuildVariants(colours, sizes, given);
  return { ...set, variants, stock: totalStock(variants) };
}

/** Differences between two variant lists, for the stock history. */
export function variantDiff(before = [], after = []) {
  const old = new Map(before.map((v) => [keyOf(v), v.stock])), out = [];
  for (const v of after) { const d = v.stock - (old.get(keyOf(v)) || 0); if (d) out.push({ color: v.color, size: v.size, change: d }); old.delete(keyOf(v)); }
  for (const [k, s] of old) if (s) { const [color, size] = k.split("\u0000"); out.push({ color, size, change: -s }); }
  return out;
}
