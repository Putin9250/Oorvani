// Stock per colour + size combination. A product with no colours or no sizes simply has fewer combinations.
export const gridOf = (colours = [], sizes = []) => {
  const cs = colours.length ? colours.map((c) => c.name) : [""], ss = sizes.length ? sizes : [""];
  return cs.flatMap((color) => ss.map((size) => ({ color, size })));
};
export const totalStock = (variants = []) => variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);

/** Builds the full grid. Keeps given numbers; when nothing was given the old single stock is shared out evenly. */
export function rebuildVariants(colours, sizes, given = [], fallbackTotal = 0) {
  const grid = gridOf(colours, sizes), have = new Map((given || []).map((v) => [v.color + "\u0000" + v.size, v.stock]));
  const spread = !(given || []).length, base = Math.floor(Math.max(0, fallbackTotal) / grid.length), extra = Math.max(0, fallbackTotal) % grid.length;
  return grid.map((g, i) => {
    const raw = have.get(g.color + "\u0000" + g.size);
    const stock = raw !== undefined ? raw : spread ? base + (i < extra ? 1 : 0) : 0;
    return { color: g.color, size: g.size, stock: Math.max(0, Math.floor(Number(stock) || 0)) };
  });
}

/** Adds variants and the matching total stock to a product update (only when colours, sizes or variants are being changed). */
export function withVariants(set, existing) {
  if (set.variants === undefined && set.colours === undefined && set.sizes === undefined) return set;
  const colours = set.colours ?? existing?.colours ?? [], sizes = set.sizes ?? existing?.sizes ?? [];
  const given = set.variants ?? existing?.variants ?? [];
  const fallback = set.stock ?? existing?.stock ?? 0;
  const variants = rebuildVariants(colours, sizes, Array.isArray(given) ? given.map((v) => ({ color: String(v.color ?? ""), size: String(v.size ?? ""), stock: v.stock })) : [], fallback);
  return { ...set, variants, stock: totalStock(variants) };
}
