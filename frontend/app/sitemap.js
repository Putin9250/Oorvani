import { getPage, listKeys, SITE_URL } from "../lib/content";

export default function sitemap() {
  return listKeys()
    .map((k) => getPage(k))
    .filter((p) => p && !p.robots.includes("noindex"))
    .map((p) => ({ url: SITE_URL + (p.route === "/" ? "" : p.route), changeFrequency: "weekly" }));
}
