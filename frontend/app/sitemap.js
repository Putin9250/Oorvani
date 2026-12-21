import { getPage, listKeys, SITE_URL } from "../lib/content";
import { getProducts } from "../lib/shop";
import { getPosts, getSeoMap } from "../lib/cms";

export const revalidate = 300;

export default async function sitemap() {
  const [seo, posts] = await Promise.all([getSeoMap(), getPosts()]);
  const ok = (path) => !seo[path]?.noindex;
  const pages = listKeys()
    .filter((k) => !k.startsWith("product__"))
    .map((k) => getPage(k))
    .filter((p) => p && !p.robots.includes("noindex") && ok(p.route))
    .map((p) => ({ url: SITE_URL + (p.route === "/" ? "" : p.route), changeFrequency: "weekly" }));
  const products = (await getProducts()).filter((p) => p.active !== false && ok("/product/" + p.slug)).map((p) => ({ url: `${SITE_URL}/product/${p.slug}`, changeFrequency: "weekly" }));
  const blog = posts.filter((p) => !p.seo?.noindex && ok("/blog/" + p.slug)).map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly" }));
  const seen = new Set();
  return [...pages, ...products, ...blog].filter((e) => !seen.has(e.url) && seen.add(e.url));
}
