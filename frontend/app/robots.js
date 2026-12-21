import { SITE_URL } from "../lib/content";
import { getSettings } from "../lib/cms";

export default async function robots() {
  const s = await getSettings();
  const disallow = ["/admin", "/checkout", "/account", "/invoice", "/order-confirmation", ...(s.robotsDisallow || [])];
  return { rules: { userAgent: "*", allow: "/", disallow }, sitemap: `${SITE_URL}/sitemap.xml` };
}
