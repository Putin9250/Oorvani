import { SITE_URL } from "../lib/content";

export default function robots() {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/checkout", "/account", "/invoice", "/order-confirmation"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
