import { getPage, PAGES, samplePosts } from "../../../lib/content";

// The storefront's fixed pages, so the admin can search them and edit their SEO texts.
export const dynamic = "force-static";
export function GET() {
  const pages = PAGES.map(getPage).map((p) => ({ path: p.route, title: p.title, description: p.description || "", noindex: /noindex/.test(p.robots || "") }));
  return Response.json({ pages, samplePosts: samplePosts().map((p) => ({ path: "/blog/" + p.slug, title: p.title + " | Oorvani", description: p.seo?.description || p.excerpt, noindex: false })) });
}
