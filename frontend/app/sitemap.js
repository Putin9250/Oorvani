import { getSeoMap } from "../lib/api";
import { allPosts } from "../lib/blog";
import { getPage, PAGES } from "../lib/content";
import { getCollections, getProducts } from "../lib/shop";
import { SITE_URL } from "../lib/site";

export const revalidate = 300;
export default async function sitemap() {
  const [seo, posts, products, cols] = await Promise.all([getSeoMap(), allPosts(), getProducts(), getCollections()]);
  const list = [
    ...PAGES.map(getPage).filter((p) => !p.robots.includes("noindex")).map((p) => ({ path: p.route, changeFrequency: "weekly" })),
    ...cols.map((c) => ({ path: "/collections/" + c.slug, changeFrequency: "weekly" })),
    ...products.map((p) => ({ path: "/product/" + p.slug, lastModified: p.updatedAt, changeFrequency: "weekly" })),
    ...posts.filter((p) => !p.seo?.noindex).map((p) => ({ path: "/blog/" + p.slug, lastModified: p.updatedAt || p.publishedAt, changeFrequency: "monthly" })),
  ];
  return list.filter((x) => !seo[x.path]?.noindex).map(({ path, ...x }) => ({ url: SITE_URL + (path === "/" ? "" : path), ...x }));
}
