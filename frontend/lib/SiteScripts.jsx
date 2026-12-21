import fs from "node:fs";
import path from "node:path";
import Script from "next/script";
import { getProducts, toClient } from "./shop";

// Public (browser-safe) config only. Never put secrets here.
const publicConfig = {
  api: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "",
};
// File time as a cache-buster so a changed main.js is always re-downloaded.
let ver = "1";
try { ver = String(Math.floor(fs.statSync(path.join(process.cwd(), "public", "assets", "main.js")).mtimeMs)); } catch {}
const safe = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

/** Hands the live catalogue to assets/main.js (cart, search, shop filters) and loads it. Rendered on every storefront page, not on /admin. */
export default async function SiteScripts() {
  const products = (await getProducts()).filter((p) => p.active !== false).map(toClient);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.OORVANI=${safe(publicConfig)};window.OORVANI_PRODUCTS=${safe(products)};` }} />
      <Script src={"/assets/main.js?v=" + ver} strategy="afterInteractive" />
    </>
  );
}
