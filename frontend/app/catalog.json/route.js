import { getSettings } from "../../lib/api";
import { getProducts, toClient } from "../../lib/shop";

// Every live product in the short form the shop script uses (search, bag, filters). One file for all pages:
// the browser fetches it once, and each page names its version (?v=...), so a new file is fetched only after products change.
export const revalidate = 30;
export async function GET(req) {
  const [products, s] = await Promise.all([getProducts(), getSettings()]);
  const pinned = new URL(req.url).searchParams.has("v");
  return Response.json(products.map((p) => toClient(p, s)), { headers: { "Cache-Control": pinned ? "public, max-age=31536000, immutable" : "public, max-age=60, stale-while-revalidate=600" } });
}
