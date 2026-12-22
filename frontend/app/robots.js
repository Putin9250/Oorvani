import { getSettings } from "../lib/api";
import { SITE_URL } from "../lib/site";

export const revalidate = 300;
export default async function robots() {
  const s = await getSettings();
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/checkout", "/account", "/invoice", "/order-confirmation", "/api/", ...(s.robotsDisallow || [])] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
