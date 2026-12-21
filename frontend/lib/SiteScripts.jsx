import Script from "next/script";
import { getProducts, toClient } from "./shop";

// Public (browser-safe) config only. Never put secrets here.
const publicConfig = {
  api: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "",
};
const safe = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

/** Hands the live catalogue to assets/main.js (cart, search, shop filters) and loads it. Rendered on every storefront page, not on /admin. */
export default async function SiteScripts() {
  const products = (await getProducts()).filter((p) => p.active !== false).map(toClient);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.OORVANI=${safe(publicConfig)};window.OORVANI_PRODUCTS=${safe(products)};` }} />
      <Script src="/assets/main.js" strategy="afterInteractive" />
    </>
  );
}
