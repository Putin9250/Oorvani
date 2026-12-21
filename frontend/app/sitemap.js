import { getPage, listKeys, SITE_URL } from "../lib/content";
import { getProducts } from "../lib/shop";

export const revalidate = 300;

export default async function sitemap() {
  const pages = listKeys()
    .filter((k) => !k.startsWith("product__"))
    .map((k) => getPage(k))
    .filter((p) => p && !p.robots.includes("noindex"))
    .map((p) => ({ url: SITE_URL + (p.route === "/" ? "" : p.route), changeFrequency: "weekly" }));
  const products = (await getProducts()).filter((p) => p.active !== false).map((p) => ({ url: `${SITE_URL}/product/${p.slug}`, changeFrequency: "weekly" }));
  return [...pages, ...products];
}
