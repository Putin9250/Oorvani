import { getPage, listKeys } from "../../../lib/content";

// List of the storefront's fixed pages (path, title, description) so the admin panel can search them and edit their SEO.
export const dynamic = "force-static";
export function GET() {
  const items = listKeys()
    .filter((k) => !k.includes("__"))
    .map((k) => getPage(k))
    .filter(Boolean)
    .map((p) => ({ path: p.route, title: p.title, description: p.description || "", noindex: /noindex/.test(p.robots || "") }));
  const staticPosts = listKeys("blog__").map((k) => getPage(k)).map((p) => ({ path: p.route, title: p.title, description: p.description || "", noindex: false }));
  return Response.json({ pages: items, samplePosts: staticPosts });
}
